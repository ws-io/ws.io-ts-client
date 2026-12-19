import { AsyncQueue } from './_internals/async-queue';
import { assertEventKey } from './_internals/event';
import type { EventKey } from './_internals/event';
import { assertEncodedPacketData } from './_internals/packet-data';
import type { WsIoClientRuntime } from './_internals/runtime';
import { waitWithTimeout } from './_internals/timing';
import {
    WsIoPacket,
    WsIoPacketType,
} from './core/packet';
import type { WsIoPacketData } from './core/packet';
import type { WsIoEncodedPacketData } from './core/packet/codecs';
import type {
    DefaultEventsMap,
    EventsMap,
} from './types';

type WsIoWebSocketData = ArrayBuffer | ArrayBufferView<ArrayBuffer>;

// Some WebSocket implementations omit the static OPEN constant.
const webSocketOpenState = 1;

enum SessionStatus {
    AwaitingInit,
    AwaitingReady,
    Closed,
    Closing,
    Created,
    Initiating,
    Ready,
}

export class WsIoClientSession<
    ToServerEvents extends EventsMap<ToServerEvents> = DefaultEventsMap,
    ToClientEvents extends EventsMap<ToClientEvents> = DefaultEventsMap,
> {
    readonly #eventDispatchAbortController = new AbortController();
    readonly #eventDispatchPromise: Promise<void>;
    readonly #eventQueue = new AsyncQueue<WsIoPacket>();
    readonly #runtime: WsIoClientRuntime<ToServerEvents, ToClientEvents>;
    readonly #ws: WebSocket;
    #phaseTimer?: ReturnType<typeof setTimeout>;
    #opened = false;
    #pingIntervalTimer?: ReturnType<typeof setTimeout>;
    #reachedReady = false;
    #cancelEventDispatch: (() => void) | undefined;
    #resolveClose: ((event?: CloseEvent) => void) | undefined;
    #status = SessionStatus.Created;

    readonly _waitForClose: Promise<CloseEvent | undefined>;

    constructor(runtime: WsIoClientRuntime<ToServerEvents, ToClientEvents>, ws: WebSocket) {
        this.#runtime = runtime;
        this.#ws = ws;
        this.#eventDispatchPromise = this.#runEventDispatcher();

        this._waitForClose = new Promise((resolve) => {
            this.#resolveClose = resolve;
            ws.onclose = (event) => this.#finishClose(event);
        });

        ws.onmessage = async (event: MessageEvent<unknown>) => {
            await this.#handleIncomingPacket(event.data).catch(() => this._close());
        };

        ws.onopen = () => {
            if (!this._isCreated) {
                this.#closeWebSocket();
                return;
            }

            this.#opened = true;
            this.#status = SessionStatus.AwaitingInit;
            this.#startHandshakeTimeout(this.#runtime._config.initPacketTimeout);

            // The server treats any one-byte binary message as a heartbeat.
            this.#pingIntervalTimer = setInterval(
                () => {
                    try {
                        this.#ws.send(new Uint8Array([0x01]));
                    } catch {
                        this._close();
                    }
                },
                this.#runtime._config.pingInterval,
            );
        };

        this.#startHandshakeTimeout(this.#runtime._config.connectTimeout);
    }

    #closeWebSocket() {
        try {
            this.#ws.close();
        } catch {
            this.#finishClose();
        }
    }

    async #dispatchEventPacket(packet: WsIoPacket) {
        if (this.#eventDispatchAbortController.signal.aborted || !this.isReady || !packet.key) return;

        const handlers = this.#runtime._eventHandlers.get(packet.key);
        if (!handlers) return;

        const data = packet.data ? this.#runtime._config.packetCodec.decodeData(packet.data) ?? [] : [];
        if (!Array.isArray(data)) throw new TypeError('Invalid event data: expected array');

        const args = data as never[];
        const pending: Array<Promise<void>> = [];
        for (const handler of handlers.values()) {
            pending.push(settleEventHandler(
                packet.key,
                () => {
                    if (this.#eventDispatchAbortController.signal.aborted || !this.isReady) return;
                    return handler(...args);
                },
            ));
        }

        await this.#waitForEventHandlers(Promise.all(pending));
    }

    #finishClose(event?: CloseEvent) {
        if (!this.#resolveClose) return;
        this.#status = SessionStatus.Closing;
        this.#stopActivity();

        this.#ws.onclose = null;
        this.#ws.onmessage = null;
        this.#ws.onopen = null;

        this.#resolveClose(event);
        this.#resolveClose = undefined;
    }

    async #handleIncomingPacket(data: unknown) {
        assertEncodedPacketData(data);
        const packet = this.#runtime._config.packetCodec.decode(data);
        switch (packet.type) {
            case WsIoPacketType.Disconnect:
                this._close();
                this.#runtime._disconnectCurrentRun().catch((error: unknown) => console.error('ws.io client disconnect failed', error));
                return;
            case WsIoPacketType.Event:
                if (!this.isReady) return;
                // Custom codecs may skip the key validation the built-in ones do.
                if (!packet.key) throw new Error('Event packet missing key');
                this.#eventQueue.send(packet);
                return;
            case WsIoPacketType.Init: return await this.#handleInitPacket(packet.data);
            case WsIoPacketType.Ready: return this.#handleReadyPacket();
        }
    }

    async #handleInitPacket(packetData?: WsIoPacketData) {
        this.#transition(SessionStatus.AwaitingInit, SessionStatus.Initiating);

        clearTimeout(this.#phaseTimer);

        const config = this.#runtime._config;
        const { packetCodec } = config;
        const responseData = await waitWithTimeout(
            config.initHandlerTimeout,
            // Optional call skips decoding, so a payload nobody reads cannot fail the handshake.
            config.initHandler?.(this, packetData && packetCodec.decodeData(packetData)),
            this.#eventDispatchAbortController.signal,
        );

        if (this.#eventDispatchAbortController.signal.aborted) return;

        const encodedResponseData = responseData !== undefined
            ? packetCodec.encodeData(responseData)
            : undefined;

        this.#transition(SessionStatus.Initiating, SessionStatus.AwaitingReady);

        this.#startHandshakeTimeout(config.readyPacketTimeout);
        const packet = WsIoPacket.newInit(encodedResponseData);
        this.#ws.send(toWsIoWebSocketData(packetCodec.encode(packet)));
    }

    #handleReadyPacket() {
        this.#transition(SessionStatus.AwaitingReady, SessionStatus.Ready);
        this.#reachedReady = true;

        clearTimeout(this.#phaseTimer);

        this.#runtime._wakeSendEventDataPromise?.();
        this.#runtime._invokeSessionReadyHandlers(this);
    }

    async #runEventDispatcher() {
        for await (const packet of this.#eventQueue) {
            if (this.#eventDispatchAbortController.signal.aborted || !this.isReady) break;

            try {
                await this.#dispatchEventPacket(packet);
            } catch {
                this._close();
                break;
            }
        }
    }

    #startHandshakeTimeout(timeout: number) {
        clearTimeout(this.#phaseTimer);
        this.#phaseTimer = setTimeout(() => this._close(), timeout);
    }

    #stopActivity() {
        clearTimeout(this.#phaseTimer);
        clearInterval(this.#pingIntervalTimer);
        this.#eventDispatchAbortController.abort();
        this.#cancelEventDispatch?.();
        this.#eventQueue.closeAndClear();
    }

    #transition(from: SessionStatus, to: SessionStatus) {
        if (this.#status !== from) throw new Error(`Invalid transition from ${SessionStatus[this.#status]} to ${SessionStatus[to]}`);
        this.#status = to;
    }

    async #waitForEventHandlers(handlers: Promise<void[]>) {
        if (this.#eventDispatchAbortController.signal.aborted) return;
        // Dispatch is serial, so only one packet can be waiting for its listeners.
        const cancelled = new Promise<void>((resolve) => {
            this.#cancelEventDispatch = resolve;
        });

        try {
            return await Promise.race([
                handlers,
                cancelled,
            ]);
        } finally {
            this.#cancelEventDispatch = undefined;
        }
    }

    get _reachedReady() {
        return this.#reachedReady;
    }

    get _isCreated() {
        return this.#status === SessionStatus.Created;
    }

    async _cleanup() {
        this.#finishClose();
        await this.#eventDispatchPromise;

        // Like ws.io-rs, a session only exists once the WebSocket opened, so failed connection attempts raise no close hooks.
        if (this.#opened) {
            try {
                await waitWithTimeout(
                    this.#runtime._config.onSessionCloseHandlerTimeout,
                    this.#runtime._config.onSessionCloseHandler?.(this),
                );
            } catch {
                // A failed hook must not block shutdown or reconnection.
            }
        }

        this.#status = SessionStatus.Closed;
        if (this.#opened) this.#runtime._invokeSessionCloseHandlers();
    }

    _close() {
        if (this.#status === SessionStatus.Closed || this.#status === SessionStatus.Closing) return;
        this.#status = SessionStatus.Closing;
        this.#stopActivity();

        // The peer can keep TCP open without completing the WebSocket close handshake.
        this.#phaseTimer = setTimeout(() => this.#finishClose(), this.#runtime._config.disconnectTimeout);
        this.#closeWebSocket();
    }

    _emitEventData(data: WsIoEncodedPacketData) {
        if (!this.isReady) throw new Error(`Cannot emit event data in invalid status: ${SessionStatus[this.#status]}`);
        // WebSocket.send() silently drops data once closing starts.
        if (this.#ws.readyState !== webSocketOpenState) throw new Error('WebSocket is not open');
        this.#ws.send(toWsIoWebSocketData(data));
        return true;
    }

    get client() {
        return this.#runtime._client;
    }

    /**
     * Sends the event on this connection only. It may overtake events buffered by `WsIoClient.emit`.
     * A reconnect never replays it.
     *
     * @throws When the session is not ready or the packet exceeds `maxOutgoingMessageSize`.
     */
    emit<E extends EventKey<ToServerEvents>>(
        event: E,
        ...params: E extends keyof ToServerEvents ? Parameters<ToServerEvents[E]> : unknown[]
    ) {
        assertEventKey(event);
        this._emitEventData(this.#runtime._encodeEvent(event, params));
    }

    get isReady() {
        return this.#status === SessionStatus.Ready;
    }
}

async function settleEventHandler(event: string, invoke: (() => unknown) | undefined) {
    try {
        const task = Promise.resolve().then(invoke);
        // Release the session and arguments even if the listener never settles.
        invoke = undefined;
        await task;
    } catch (error) {
        // Let other listeners and later packets continue after a listener fails.
        // eslint-disable-next-line no-console -- Debug level matches ws.io-rs, which logs listener failures at debug.
        console.debug('ws.io client event handler failed', event, error);
    }
}

function toWsIoWebSocketData(data: WsIoEncodedPacketData): WsIoWebSocketData {
    // ArrayBuffer.isView works across realms.
    if (!ArrayBuffer.isView(data)) return data;
    if (data.buffer instanceof ArrayBuffer) {
        return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    }

    return Uint8Array.from(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
}
