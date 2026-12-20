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
import { invokeAndWait } from './timing';

// The shared listener map erases each event's argument types after registration.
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
    #sessionCloseHandlers?: Map<number, SessionHandler<ToServerEvents, ToClientEvents>>;
    #sessionReadyHandlers?: Map<number, SessionHandler<ToServerEvents, ToClientEvents>>;
    #cancelController: AbortController | undefined;
    #connectionLoopPromise?: Promise<void>;
    #nextEventHandlerId = 0;
    #nextSessionHandlerId = 0;
    #sendEventDataPromise?: Promise<void>;
    #session: undefined | WsIoClientSession<ToServerEvents, ToClientEvents>;

    readonly _client: WsIoClient<ToServerEvents, ToClientEvents>;
    readonly _config: Readonly<ResolvedWsIoClientConfig<ToServerEvents, ToClientEvents>>;
    readonly _eventHandlers = new Map<string, Map<number, EventHandler>>();
    _hasPriorReadySession = false;
    _wakeSendEventDataPromise: (() => void) | undefined;

    constructor(
        client: WsIoClient<ToServerEvents, ToClientEvents>,
        url: string | URL,
        config?: WsIoClientConfig<ToServerEvents, ToClientEvents>,
    ) {
        url = resolveWebSocketUrl(url);
        const defaults = {
            connectTimeout: 10 * 1000,
            disconnectTimeout: 5 * 1000,
            initHandlerTimeout: 3 * 1000,
            initPacketTimeout: 5 * 1000,
            onSessionCloseHandlerTimeout: 2 * 1000,
            // Match the ws.io-rs default message and frame limit.
            maxOutgoingMessageSize: 4 * 1024 * 1024,
            packetCodec: wsIoPacketMsgpackCodec,
            pingInterval: 25 * 1000,
            readyPacketTimeout: 5 * 1000,
            reconnectDelay: 1 * 1000,
            requestPath: '/ws.io',
        } satisfies ResolvedWsIoClientConfig<ToServerEvents, ToClientEvents>;

        this._config = config === undefined ? defaults : defu(config, defaults);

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

    #invokeSessionHandler(handler: SessionHandler<ToServerEvents, ToClientEvents>, kind: 'close' | 'ready') {
        invokeSessionCallback(() => handler(this._client), `ws.io client session ${kind} listener failed`);
    }

    #invokeSessionHandlers(
        handlers: Map<number, SessionHandler<ToServerEvents, ToClientEvents>>,
        kind: 'close' | 'ready',
        handlerIds = [...handlers.keys()],
    ) {
        for (const handlerId of handlerIds) {
            const handler = handlers.get(handlerId);
            if (handler) this.#invokeSessionHandler(handler, kind);
        }
    }

    async #runConnection() {
        const ws = new WebSocket(this.#connectUrl);
        ws.binaryType = 'arraybuffer';

        const session = new WsIoClientSession(this, ws);
        this.#session = session;

        await session._waitForClose;
        this.#session = undefined;
        await session._cleanup();
        return session._reachedReady;
    }

    async #stopRun(controller: AbortController | undefined) {
        if (!controller || controller !== this.#cancelController) return;
        this.#cancelController = undefined;
        controller.abort();
        this.#session?._close();

        this.#sendEventDataQueue.closeAndClear();
        this._wakeSendEventDataPromise?.();
        await this.#sendEventDataPromise;

        await this.#connectionLoopPromise;
    }

    get _isSessionReady() {
        return this.#session?.isReady ?? false;
    }

    get _readySession() {
        return this.#session?.isReady ? this.#session : undefined;
    }

    async _connect() {
        await this.#operateLock.withLock(() => {
            if (this.#cancelController) return;
            const controller = new AbortController();
            this.#cancelController = controller;
            this._hasPriorReadySession = false;

            this.#connectionLoopPromise = (async () => {
                let consecutiveFailures = 0;
                while (this.#cancelController) {
                    try {
                        if (await this.#runConnection()) {
                            consecutiveFailures = 0;
                            this._hasPriorReadySession = true;
                        } else {
                            consecutiveFailures++;
                        }
                    } catch {
                        consecutiveFailures++;
                    }

                    if (this.#cancelController) {
                        await delay(
                            getReconnectDelay(this._config.reconnectDelay, this._config.maxReconnectDelay, consecutiveFailures),
                            controller.signal,
                        );
                    }
                }
            })();

            this.#sendEventDataQueue.reopen();
            this.#sendEventDataPromise = (async () => {
                for await (const data of this.#sendEventDataQueue) {
                    // Disconnect can wake the sender before it starts waiting on this packet.
                    while (this.#cancelController) {
                        try {
                            if (this.#session?._emitEventData(data)) break;
                        } catch {
                            // Retry the same packet when the next session is ready.
                        }

                        // Register before yielding so a ready notification cannot be missed.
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
        await this.#operateLock.withLock(async () => await this.#stopRun(this.#cancelController));
    }

    // Captures the run at call time so a request queued behind disconnect() and connect() cannot stop the new run.
    async _disconnectCurrentRun() {
        const controller = this.#cancelController;
        await this.#operateLock.withLock(async () => await this.#stopRun(controller));
    }

    _emit(event: string, params?: unknown[]) {
        if (!this.#cancelController) throw new Error('Cannot emit while the client is not connected');
        this.#sendEventDataQueue.send(this._encodeEvent(event, params));
    }

    _encodeEvent(event: string, params?: unknown[]) {
        const { packetCodec } = this._config;
        const data = packetCodec.encode(WsIoPacket.newEvent(event, params?.length ? packetCodec.encodeData(params) : undefined));
        if (data.byteLength > this._config.maxOutgoingMessageSize) {
            throw new RangeError(
                `Packet size ${data.byteLength} exceeds maxOutgoingMessageSize ${this._config.maxOutgoingMessageSize}`,
            );
        }

        return data;
    }

    _invokeSessionCloseHandlers() {
        if (this.#sessionCloseHandlers) this.#invokeSessionHandlers(this.#sessionCloseHandlers, 'close');
    }

    _invokeSessionReadyHandlers(session: WsIoClientSession<ToServerEvents, ToClientEvents>) {
        // Snapshot before the hook so it cannot trigger an immediate listener twice.
        const handlers = this.#sessionReadyHandlers;
        const handlerIds = handlers && [...handlers.keys()];
        invokeSessionCallback(
            () => this._config.onSessionReadyHandler?.(session, { isReconnect: this._hasPriorReadySession }),
            'ws.io client session ready handler failed',
        );

        if (handlers) this.#invokeSessionHandlers(handlers, 'ready', handlerIds);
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
            // off(event) may have removed the original map since registration.
            const currentHandlers = this._eventHandlers.get(event);
            if (currentHandlers?.delete(handlerId) && !currentHandlers.size) this._eventHandlers.delete(event);
        };
    }

    _off(event: string) {
        this._eventHandlers.delete(event);
    }

    _onSessionClose(handler: SessionHandler<ToServerEvents, ToClientEvents>) {
        return this.#addSessionHandler(this.#sessionCloseHandlers ??= new Map<number, typeof handler>(), handler);
    }

    _onSessionReady(handler: SessionHandler<ToServerEvents, ToClientEvents>, immediate = false) {
        const removeHandler = this.#addSessionHandler(this.#sessionReadyHandlers ??= new Map<number, typeof handler>(), handler);
        if (immediate && this._isSessionReady) this.#invokeSessionHandler(handler, 'ready');
        return removeHandler;
    }
}

function getReconnectDelay(base: number, max: number | undefined, failures: number) {
    if (max === undefined || max <= base) return base;
    // Cap the exponent to avoid 0 × Infinity after repeated failures with zero delay.
    const upper = Math.min(base * 2 ** Math.min(Math.max(failures - 1, 0), 31), max);
    return base + Math.random() * (upper - base);
}

function invokeSessionCallback(invoke: () => Promisable<void>, errorMessage: string) {
    invokeAndWait(invoke).catch((error: unknown) => console.error(errorMessage, error));
}

function resolvePath(path: string) {
    const segments = path.split('/').filter(Boolean);
    if (segments.some((segment) => segment === '.' || segment === '..' || /[^\w.-]/.test(segment))) {
        throw new TypeError(`Invalid path: ${path}`);
    }

    return `/${segments.join('/')}`;
}

function resolveWebSocketUrl(url: string | URL) {
    const resolved = new URL(url, globalThis.document?.baseURI ?? globalThis.location?.href);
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

    // URL.hash is empty for both a missing fragment and a trailing '#'.
    if (resolved.href.includes('#')) throw new TypeError('WebSocket URL cannot contain a fragment');
    return resolved;
}

// Signed 32-bit timer limit; larger delays fire almost immediately (1 ms in Node).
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

    if (config.pingInterval === 0) throw new RangeError('pingInterval must be greater than 0');
}
