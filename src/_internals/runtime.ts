import { delay } from '@kikiutils/shared/time';
import { defu } from 'defu';
import Mutex from 'p-mutex';
import type {
    ArrayValues,
    Promisable,
} from 'type-fest';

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
import type { ResolvedWsIoClientConfig } from './config';
import {
    raceAbort,
    waitWithTimeout,
} from './timing';

// Handlers are stored untyped; callers narrow arguments through the client's events map
export type EventHandler = (...args: never[]) => unknown;

export type SessionHandler<
    ToServerEvents extends EventsMap<ToServerEvents> = DefaultEventsMap,
    ToClientEvents extends EventsMap<ToClientEvents> = DefaultEventsMap,
> = (client: WsIoClient<ToServerEvents, ToClientEvents>) => Promisable<void>;

export class WsIoClientRuntime<
    ToServerEvents extends EventsMap<ToServerEvents> = DefaultEventsMap,
    ToClientEvents extends EventsMap<ToClientEvents> = DefaultEventsMap,
> {
    readonly #connectUrl: URL;
    readonly #operateLock = new Mutex();
    readonly #sendEventDataQueue = new AsyncQueue<WsIoEncodedPacketData>();
    readonly #sessionCloseHandlers = new Map<number, SessionHandler<ToServerEvents, ToClientEvents>>();
    readonly #sessionReadyHandlers = new Map<number, SessionHandler<ToServerEvents, ToClientEvents>>();
    #cancelController?: AbortController;
    #connectionLoopPromise?: Promise<void>;
    #nextEventHandlerId = 0;
    #nextSessionHandlerId = 0;
    #running = false;
    #sendEventDataPromise?: Promise<void>;
    #session?: WsIoClientSession<ToServerEvents, ToClientEvents>;

    readonly _client: WsIoClient<ToServerEvents, ToClientEvents>;
    readonly _config: Readonly<ResolvedWsIoClientConfig<ToServerEvents, ToClientEvents>>;
    readonly _eventHandlers = new Map<string, Map<number, EventHandler>>();
    // Whether an earlier session of the current connect() reached ready
    _isReconnect = false;
    _wakeSendEventDataPromise?: () => void;

    constructor(
        client: WsIoClient<ToServerEvents, ToClientEvents>,
        url: string | URL,
        config?: WsIoClientConfig<ToServerEvents, ToClientEvents>,
    ) {
        url = resolveWebSocketUrl(url);
        this._config = defu(
            config,
            {
                connectTimeout: 10 * 1000,
                disconnectTimeout: 5 * 1000,
                initHandlerTimeout: 3 * 1000,
                initPacketTimeout: 5 * 1000,
                onSessionCloseHandlerTimeout: 2 * 1000,
                // Browsers and Node send each message as one frame; matches the ws.io-rs server max_frame_size
                maxOutgoingMessageSize: 8 * 1024 * 1024,
                packetCodec: wsIoPacketMsgpackCodec,
                pingInterval: 25 * 1000,
                readyPacketTimeout: 5 * 1000,
                reconnectDelay: 1 * 1000,
                requestPath: '/ws.io',
            } satisfies ResolvedWsIoClientConfig<ToServerEvents, ToClientEvents>,
        );

        validateConfig(this._config);

        const namespace = resolvePath(url.pathname);
        const requestPath = resolvePath(this._config.requestPath);
        url.searchParams.set('namespace', namespace);
        url.pathname = requestPath;
        this.#connectUrl = url;
        this._client = client;
    }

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
        // eslint-disable-next-line unicorn/no-useless-spread -- snapshot so listeners added during dispatch are not invoked by this loop
        for (const handlerId of [...handlers.keys()]) {
            const handler = handlers.get(handlerId);
            if (handler) this.#invokeSessionHandler(handler, kind);
        }
    }

    async #runConnection() {
        const ws = new WebSocket(this.#connectUrl);
        ws.binaryType = 'arraybuffer';

        const session = new WsIoClientSession(this, ws);
        this.#session = session;

        const cancelSignal = this.#cancelController!.signal;
        const connectTimeoutAbortController = new AbortController();
        try {
            const connection = Promise.race([
                (async () => {
                    await delay(this._config.connectTimeout, connectTimeoutAbortController.signal);
                    if (connectTimeoutAbortController.signal.aborted) return;

                    if (session._isCreated) {
                        await this.#closeSessionAndWait(session);
                        return;
                    }

                    await session._waitForClose;
                })(),
                session._waitForClose,
            ]);

            await raceAbort(connection, cancelSignal);
            if (cancelSignal.aborted) await this.#closeSessionAndWait(session);
        } finally {
            connectTimeoutAbortController.abort();
            this.#session = undefined;
            await session._cleanup();
        }

        return session._reachedReady;
    }

    get _isSessionReady() {
        return this.#session?.isReady ?? false;
    }

    async _connect() {
        await this.#operateLock.withLock(() => {
            if (this.#running) return;
            this.#cancelController = new AbortController();
            this.#running = true;
            this._isReconnect = false;

            this.#connectionLoopPromise = (async () => {
                // Owned by this connect() so a later connect() starts without backoff
                let failures = 0;
                while (this.#running) {
                    try {
                        if (await this.#runConnection()) {
                            failures = 0;
                            this._isReconnect = true;
                        } else {
                            failures++;
                        }
                    } catch {
                        failures++;
                    }

                    if (this.#running) {
                        await delay(
                            getReconnectDelay(this._config.reconnectDelay, this._config.maxReconnectDelay, failures),
                            this.#cancelController!.signal,
                        );
                    }
                }
            })();

            this.#sendEventDataQueue.reopen();
            this.#sendEventDataPromise = (async () => {
                for await (const data of this.#sendEventDataQueue) {
                    // Checking #running before every wait means a disconnect that fired before the wake was
                    // registered still ends the loop
                    while (this.#running) {
                        try {
                            if (this.#session?._emitEventData(data)) break;
                        } catch {
                            // The session is not ready; keep the packet and retry on the next wake.
                        }

                        // Registered in the same tick as the failed attempt, so a ready wake cannot slip between them
                        await new Promise<void>((resolve) => {
                            this._wakeSendEventDataPromise = resolve;
                        });

                        this._wakeSendEventDataPromise = undefined;
                    }
                }
            })();
        });
    }

    async _disconnect() {
        await this.#operateLock.withLock(async () => {
            if (!this.#running) return;
            this.#running = false;
            this.#cancelController?.abort();

            this.#sendEventDataQueue.closeAndClear();
            this._wakeSendEventDataPromise?.();
            await this.#sendEventDataPromise;

            await this.#connectionLoopPromise;
        });
    }

    _emit(event: string, params?: unknown[]) {
        if (!this.#running) throw new Error('Cannot emit while the client is not connected');
        const { packetCodec } = this._config;
        const data = packetCodec.encode(WsIoPacket.newEvent(event, params ? packetCodec.encodeData(params) : undefined));
        if (data.byteLength > this._config.maxOutgoingMessageSize) {
            throw new RangeError(
                `Packet size ${data.byteLength} exceeds maxOutgoingMessageSize ${this._config.maxOutgoingMessageSize}`,
            );
        }

        this.#sendEventDataQueue.send(data);
    }

    _invokeSessionCloseHandlers() {
        this.#invokeSessionHandlers(this.#sessionCloseHandlers, 'close');
    }

    _invokeSessionReadyHandlers() {
        this.#invokeSessionHandlers(this.#sessionReadyHandlers, 'ready');
    }

    _on(event: string, callback: EventHandler) {
        let handlers = this._eventHandlers.get(event);
        if (!handlers) {
            handlers = new Map<number, EventHandler>();
            this._eventHandlers.set(event, handlers);
        }

        const handlerId = this.#nextEventHandlerId++;
        handlers.set(handlerId, callback);
        return () => {
            // Look up again: off(event) may have replaced the map since registration
            const currentHandlers = this._eventHandlers.get(event);
            if (currentHandlers?.delete(handlerId) && !currentHandlers.size) this._eventHandlers.delete(event);
        };
    }

    _off(event: string) {
        this._eventHandlers.delete(event);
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

function getReconnectDelay(base: number, max: number | undefined, failures: number) {
    if (max === undefined || max <= base) return base;
    // Capping the exponent keeps a zero base from becoming 0 × Infinity = NaN after many failures
    const upper = Math.min(base * 2 ** Math.min(Math.max(failures - 1, 0), 31), max);
    return base + Math.random() * (upper - base);
}

function resolvePath(path: string) {
    const segments = path.split('/').filter(Boolean);
    if (segments.some((segment) => segment === '.' || segment === '..' || /[^\w.-]/.test(segment))) {
        throw new TypeError(`Invalid path: ${path}`);
    }

    return `/${segments.join('/')}`;
}

// Mirrors the browser WebSocket constructor: relative URLs resolve against the page and http(s) maps to ws(s).
// Always copies, so a caller-owned URL is not rewritten.
function resolveWebSocketUrl(url: string | URL) {
    const resolved = new URL(url, globalThis.location?.href);
    switch (resolved.protocol) {
        case 'http:':
            resolved.protocol = 'ws:';
            break;
        case 'https:':
            resolved.protocol = 'wss:';
            break;
        case 'ws:':
        case 'wss:':
            break;
        default: throw new TypeError(`Invalid URL scheme: ${resolved.protocol.slice(0, -1)}`);
    }

    return resolved;
}

// setTimeout treats delays above this as 1ms
const maxTimerDelay = 2 ** 31 - 1;

const durationConfigKeys = [
    'connectTimeout',
    'disconnectTimeout',
    'initHandlerTimeout',
    'initPacketTimeout',
    'maxReconnectDelay',
    'onSessionCloseHandlerTimeout',
    'pingInterval',
    'readyPacketTimeout',
    'reconnectDelay',
] as const;

function validateConfig(
    config: Readonly<Pick<ResolvedWsIoClientConfig, 'maxOutgoingMessageSize' | ArrayValues<typeof durationConfigKeys>>>,
) {
    for (const key of durationConfigKeys) {
        const value = config[key];
        if (value === undefined && key === 'maxReconnectDelay') continue;
        if (typeof value !== 'number') throw new TypeError(`${key} must be a number`);
        if (!(value >= 0 && value <= maxTimerDelay)) throw new RangeError(`${key} must be between 0 and ${maxTimerDelay}`);
    }

    if (!Number.isSafeInteger(config.maxOutgoingMessageSize) || config.maxOutgoingMessageSize <= 0) {
        throw new RangeError('maxOutgoingMessageSize must be a positive safe integer');
    }

    // A zero interval would send heartbeats in a tight loop
    if (config.pingInterval === 0) throw new RangeError('pingInterval must be greater than 0');
}
