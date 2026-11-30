import { defu } from 'defu';
import Mutex from 'p-mutex';
import type { Promisable } from 'type-fest';

import type { WsIoClient } from '../';
import { WsIoPacket } from '../core/packet';
import type { WsIoEncodedPacketData } from '../core/packet/codecs';
import { wsIoPacketMsgpackCodec } from '../core/packet/codecs/msgpack';
import { WsIoClientSession } from '../session';
import type {
    DefaultEventsMap,
    EventsMap,
} from '../types';
import type { WsIoClientConfig } from '../types/config';

import { AsyncQueue } from './async-queue';
import { AtomicStatus } from './atomic-status';
import type { ResolvedWsIoClientConfig } from './config';
import {
    delay,
    waitWithTimeout,
} from './timing';

// Handlers are stored untyped; callers narrow arguments through the client's events map
export type EventHandler = (...args: never[]) => unknown;

export type SessionHandler<
    ToServerEvents extends EventsMap<ToServerEvents> = DefaultEventsMap,
    ToClientEvents extends EventsMap<ToClientEvents> = DefaultEventsMap,
> = (client: WsIoClient<ToServerEvents, ToClientEvents>) => Promisable<void>;

// Enums
enum RuntimeStatus {
    Running,
    Stopped,
    Stopping,
}

// Classes
export class WsIoClientRuntime<
    ToServerEvents extends EventsMap<ToServerEvents> = DefaultEventsMap,
    ToClientEvents extends EventsMap<ToClientEvents> = DefaultEventsMap,
> {
    // Private properties
    readonly #connectUrl: URL;
    readonly #operateLock = new Mutex();
    readonly #sendEventDataQueue = new AsyncQueue<WsIoEncodedPacketData>();
    readonly #sessionCloseHandlers = new Map<number, SessionHandler<ToServerEvents, ToClientEvents>>();
    readonly #sessionReadyHandlers = new Map<number, SessionHandler<ToServerEvents, ToClientEvents>>();
    readonly #status = new AtomicStatus(RuntimeStatus.Stopped);
    #cancel?: () => void;
    #connectionLoopPromise?: Promise<void>;
    #nextEventHandlerId = 0;
    #nextSessionHandlerId = 0;
    #sendEventDataPromise?: Promise<void>;
    #session?: WsIoClientSession<ToServerEvents, ToClientEvents>;
    #wakeReconnectWaitAbortController?: AbortController;

    // Internal properties
    readonly _client: WsIoClient<ToServerEvents, ToClientEvents>;
    readonly _config: Readonly<ResolvedWsIoClientConfig<ToServerEvents, ToClientEvents>>;
    readonly _eventHandlers: Record<string, Map<number, EventHandler>> = {};
    _cancelled?: Promise<void>;
    _wakeSendEventDataPromise?: () => void;

    constructor(
        client: WsIoClient<ToServerEvents, ToClientEvents>,
        url: string | URL,
        config?: WsIoClientConfig<ToServerEvents, ToClientEvents>,
    ) {
        if (typeof url === 'string') url = new URL(url);
        if (url.protocol !== 'ws:' && url.protocol !== 'wss:') {
            throw new Error(`Invalid URL scheme: ${url.protocol.slice(0, -1)}`);
        }

        this._config = defu(
            config,
            {
                connectTimeout: 10 * 1000,
                disconnectTimeout: 5 * 1000,
                initHandlerTimeout: 3 * 1000,
                initPacketTimeout: 5 * 1000,
                onSessionCloseHandlerTimeout: 2 * 1000,
                packetCodec: wsIoPacketMsgpackCodec,
                pingInterval: 25 * 1000,
                readyPacketTimeout: 5 * 1000,
                reconnectDelay: 1 * 1000,
                requestPath: '/ws.io',
            } satisfies ResolvedWsIoClientConfig<ToServerEvents, ToClientEvents>,
        );

        const namespace = resolvePath(url.pathname);
        const requestPath = resolvePath(this._config.requestPath);
        url.searchParams.set('namespace', namespace);
        url.pathname = requestPath;
        this.#connectUrl = url;
        this._client = client;
    }

    // Private methods
    #addSessionHandler(
        handlers: Map<number, SessionHandler<ToServerEvents, ToClientEvents>>,
        handler: SessionHandler<ToServerEvents, ToClientEvents>,
    ) {
        const handlerId = this.#nextSessionHandlerId++;
        handlers.set(handlerId, handler);
        return () => void handlers.delete(handlerId);
    }

    async #closeSessionAndWait(session: WsIoClientSession<ToServerEvents, ToClientEvents>) {
        session._close();
        try {
            await waitWithTimeout(this._config.disconnectTimeout, session._waitForClose);
        } catch {
            // Continue cleanup if the WebSocket close event does not arrive in time.
        }
    }

    #invokeSessionHandler(handler: SessionHandler<ToServerEvents, ToClientEvents>, kind: 'close' | 'ready') {
        (async () => await handler(this._client))().catch(
            (error: unknown) => console.error(`ws.io client session ${kind} listener failed`, error),
        );
    }

    #invokeSessionHandlers(
        handlers: Map<number, SessionHandler<ToServerEvents, ToClientEvents>>,
        kind: 'close' | 'ready',
    ) {
        // Snapshot ids so listeners added during dispatch do not run for the current session
        // eslint-disable-next-line unicorn/no-useless-spread -- copy keys so deletions during dispatch are honored
        for (const handlerId of [...handlers.keys()]) {
            const handler = handlers.get(handlerId);
            if (handler) this.#invokeSessionHandler(handler, kind);
        }
    }

    async #runConnection() {
        // Connect to server
        const ws = new WebSocket(this.#connectUrl);
        ws.binaryType = 'arraybuffer';

        // Create session
        const session = new WsIoClientSession(this, ws);
        this.#session = session;

        const connectTimeoutAbortController = new AbortController();
        try {
            await Promise.race([
                (async () => {
                    await this._cancelled;
                    await this.#closeSessionAndWait(session);
                })(),
                (async () => {
                    await delay(this._config.connectTimeout, connectTimeoutAbortController.signal);
                    if (connectTimeoutAbortController.signal.aborted) return;

                    if (session._isCreated) {
                        await this.#closeSessionAndWait(session);
                        return;
                    }

                    await session._waitForClose;
                })(),
                this.#session._waitForClose,
            ]);
        } finally {
            connectTimeoutAbortController.abort();
            this.#session = undefined;
            await session._cleanup();
        }

        return session._reachedReady;
    }

    // Internal getters
    get _isSessionReady() {
        return this.#session?.isReady ?? false;
    }

    // Internal methods
    async _connect() {
        // Lock to prevent concurrent operation
        await this.#operateLock.withLock(() => {
            switch (this.#status.get()) {
                case RuntimeStatus.Running: return;
                case RuntimeStatus.Stopped:
                    this.#status.store(RuntimeStatus.Running);
                    break;
                default: throw new Error('unreachable');
            }

            // Create new cancel token
            this._cancelled = new Promise<void>((resolve) => void (this.#cancel = resolve));

            // Create connection loop promise
            this.#connectionLoopPromise = (async () => {
                // Owned by this connect() so a later connect() starts without backoff
                let failures = 0;
                while (true) {
                    if (!this.#status.is(RuntimeStatus.Running)) break;
                    try {
                        failures = await this.#runConnection() ? 0 : failures + 1;
                    } catch {
                        failures++;
                    }

                    if (this.#status.is(RuntimeStatus.Running)) {
                        this.#wakeReconnectWaitAbortController = new AbortController();
                        await delay(
                            getReconnectDelay(this._config.reconnectDelay, this._config.maxReconnectDelay, failures),
                            this.#wakeReconnectWaitAbortController.signal,
                        );
                    }
                }
            })();

            // Create send event data promise
            this.#sendEventDataQueue.reopen();
            this.#sendEventDataPromise = (async () => {
                for await (const data of this.#sendEventDataQueue) {
                    while (true) {
                        try {
                            if (this.#session?._emit_event_data(data)) break;
                        } catch {
                            // Keep the packet queued and register a wake callback before retrying.
                        }

                        let emitted = false;
                        await new Promise<void>((resolve) => {
                            const wake = () => {
                                if (this._wakeSendEventDataPromise === wake) this._wakeSendEventDataPromise = undefined;
                                resolve();
                            };

                            this._wakeSendEventDataPromise = wake;

                            try {
                                if (this.#session?._emit_event_data(data)) {
                                    emitted = true;
                                    wake();
                                }
                            } catch {
                                // Leave the wake callback registered for the next ready session or shutdown.
                            }
                        });

                        if (
                            emitted
                            || !this.#status.is(RuntimeStatus.Running)
                            || this.#sendEventDataQueue.closed
                        ) break;
                    }
                }
            })();
        });
    }

    async _disconnect() {
        // Lock to prevent concurrent operation
        await this.#operateLock.withLock(async () => {
            switch (this.#status.get()) {
                case RuntimeStatus.Running:
                    this.#status.store(RuntimeStatus.Stopping);
                    break;
                case RuntimeStatus.Stopped: return;
                default: throw new Error('unreachable');
            }

            // Cancel token to abort all waiting operations
            this.#cancel?.();

            // Close send event data queue and await send event data promise termination
            this.#sendEventDataQueue.closeAndClear();
            this._wakeSendEventDataPromise?.();
            await this.#sendEventDataPromise;

            // Wake reconnect loop to break out of sleep early
            this.#wakeReconnectWaitAbortController?.abort();

            try {
                // Await connection loop promise termination
                await this.#connectionLoopPromise;
            } finally {
                this.#status.store(RuntimeStatus.Stopped);
            }
        });
    }

    _emit(event: string, params?: unknown[]) {
        this.#status.ensure(RuntimeStatus.Running, (status) => `Cannot emit in invalid status: ${status}`);
        this.#sendEventDataQueue.send(
            this._config.packetCodec.encode(
                WsIoPacket.newEvent(event, params ? this._config.packetCodec.encodeData(params) : undefined),
            ),
        );
    }

    _invokeSessionCloseHandlers() {
        this.#invokeSessionHandlers(this.#sessionCloseHandlers, 'close');
    }

    _invokeSessionReadyHandlers() {
        this.#invokeSessionHandlers(this.#sessionReadyHandlers, 'ready');
    }

    _on(event: string, callback: EventHandler) {
        if (!event) throw new Error('Event key cannot be empty');
        const handlers = this._eventHandlers[event] ||= new Map();
        const nextEventHandlerId = this.#nextEventHandlerId++;
        handlers.set(nextEventHandlerId, callback);
        return nextEventHandlerId;
    }

    _off(event: string) {
        delete this._eventHandlers[event];
    }

    _offByHandlerId(event: string, handlerId: number) {
        const handlers = this._eventHandlers[event];
        if (handlers) {
            handlers.delete(handlerId);
            if (!handlers.size) this._off(event);
        }
    }

    _onSessionClose(handler: SessionHandler<ToServerEvents, ToClientEvents>) {
        return this.#addSessionHandler(this.#sessionCloseHandlers, handler);
    }

    _onSessionReady(handler: SessionHandler<ToServerEvents, ToClientEvents>, immediate = false) {
        const removeHandler = this.#addSessionHandler(this.#sessionReadyHandlers, handler);
        if (immediate && this._isSessionReady) this.#invokeSessionHandler(handler, 'ready');
        return removeHandler;
    }
}

// Functions
function getReconnectDelay(base: number, max: number | undefined, failures: number) {
    if (max === undefined || max <= base) return base;
    const upper = Math.min(base * 2 ** Math.max(failures - 1, 0), max);
    return base + Math.random() * (upper - base);
}

function resolvePath(path: string) {
    const segments = path.split('/').filter(Boolean);
    if (segments.some((segment) => segment === '.' || segment === '..' || /[^\w.-]/.test(segment))) {
        throw new Error(`Invalid path: ${path}`);
    }

    return `/${segments.join('/')}`;
}
