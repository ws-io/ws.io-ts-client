import { AsyncQueue } from './_internals/async-queue';
import { AtomicStatus } from './_internals/atomic-status';
import { assertEncodedPacketData } from './_internals/packet-data';
import type { WsIoClientRuntime } from './_internals/runtime';
import {
    raceAbort,
    waitWithTimeout,
} from './_internals/timing';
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

// Equals WebSocket.OPEN; a literal so environments whose WebSocket lacks the static constants still work
const webSocketOpenState = 1;

// Enums
enum SessionStatus {
    AwaitingInit,
    AwaitingReady,
    Closed,
    Closing,
    Created,
    Initiating,
    Ready,
}

// Classes
export class WsIoClientSession<
    ToServerEvents extends EventsMap<ToServerEvents> = DefaultEventsMap,
    ToClientEvents extends EventsMap<ToClientEvents> = DefaultEventsMap,
> {
    // Private properties
    readonly #eventDispatchAbortController = new AbortController();
    readonly #eventDispatchPromise: Promise<void>;
    readonly #eventQueue = new AsyncQueue<WsIoPacket>();
    readonly #runtime: WsIoClientRuntime<ToServerEvents, ToClientEvents>;
    readonly #status = new AtomicStatus(SessionStatus.Created);
    readonly #ws: WebSocket;
    #initPacketTimer?: ReturnType<typeof setTimeout>;
    #pingIntervalTimer?: ReturnType<typeof setTimeout>;
    #readyPacketTimer?: ReturnType<typeof setTimeout>;
    #reachedReady = false;
    #resolveClose?: (event?: CloseEvent) => void;

    // Internal properties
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
            if (!this.#status.is(SessionStatus.Created)) {
                this.#closeWebSocket();
                return;
            }

            this.#status.store(SessionStatus.AwaitingInit);
            this.#initPacketTimer = setTimeout(
                () => {
                    if (this.#status.is(SessionStatus.AwaitingInit)) this._close();
                },
                this.#runtime._config.initPacketTimeout,
            );

            // The server treats any 1-byte binary frame as a heartbeat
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
    }

    // Private methods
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

        // Wire data is untrusted; the events map only describes the expected shape
        const args = data as never[];
        const handlersPromise = Promise.all(
            [...handlers.values()].map(async (handler) => {
                try {
                    await Promise.resolve().then(() => {
                        if (this.#eventDispatchAbortController.signal.aborted || !this.isReady) return;
                        return handler(...args);
                    });
                } catch {
                    // Let other listeners and later packets continue after a listener fails.
                }
            }),
        );

        await raceAbort(handlersPromise, this.#eventDispatchAbortController.signal);
    }

    #finishClose(event?: CloseEvent) {
        if (!this.#status.is(SessionStatus.Closed)) this.#status.store(SessionStatus.Closing);
        this.#stopEventDispatch();

        this.#ws.onclose = null;
        this.#ws.onmessage = null;
        this.#ws.onopen = null;

        this.#resolveClose?.(event);
        this.#resolveClose = undefined;
    }

    #handleDisconnectPacket() {
        this._close();
        this.#runtime._disconnect().catch((error: unknown) => console.error('ws.io client disconnect failed', error));
    }

    #handleEventPacket(packet: WsIoPacket) {
        // Custom codecs may skip the key validation the built-in ones do
        if (!packet.key) throw new Error('Event packet missing key');
        this.#eventQueue.send(packet);
    }

    async #handleIncomingPacket(data: unknown) {
        // Pass the original buffer through so custom codecs receive what the socket delivered
        assertEncodedPacketData(data);
        const packet = this.#runtime._config.packetCodec.decode(data);
        switch (packet.type) {
            case WsIoPacketType.Disconnect: return this.#handleDisconnectPacket();
            case WsIoPacketType.Event:
                if (!this.isReady) return;
                return this.#handleEventPacket(packet);
            case WsIoPacketType.Init: return await this.#handleInitPacket(packet.data);
            case WsIoPacketType.Ready: return this.#handleReadyPacket();
        }
    }

    async #handleInitPacket(packetData?: WsIoPacketData) {
        const status = this.#status.get();
        switch (status) {
            case SessionStatus.AwaitingInit:
                this.#status.tryTransition(status, SessionStatus.Initiating);
                break;
            default: throw new Error(`Received init packet in invalid status: ${status}`);
        }

        if (this.#initPacketTimer) clearTimeout(this.#initPacketTimer);

        const decodedPacketData = packetData
            ? this.#runtime._config.packetCodec.decodeData(packetData)
            : undefined;

        const responseData = await waitWithTimeout(
            this.#runtime._config.initHandlerTimeout,
            this.#runtime._config.initHandler?.(this, decodedPacketData),
        );

        const encodedResponseData = responseData !== undefined
            ? this.#runtime._config.packetCodec.encodeData(responseData)
            : undefined;

        this.#status.tryTransition(SessionStatus.Initiating, SessionStatus.AwaitingReady);

        this.#readyPacketTimer = setTimeout(
            () => {
                if (this.#status.is(SessionStatus.AwaitingReady)) this._close();
            },
            this.#runtime._config.readyPacketTimeout,
        );

        this.#sendPacket(WsIoPacket.newInit(encodedResponseData));
    }

    #handleReadyPacket() {
        const status = this.#status.get();
        switch (status) {
            case SessionStatus.AwaitingReady:
                this.#status.tryTransition(status, SessionStatus.Ready);
                this.#reachedReady = true;
                break;
            default: throw new Error(`Received ready packet in invalid status: ${status}`);
        }

        if (this.#readyPacketTimer) clearTimeout(this.#readyPacketTimer);

        this.#runtime._wakeSendEventDataPromise?.();

        (async () => await this.#runtime._config.onSessionReadyHandler?.(this))().catch(
            (error: unknown) => console.error('ws.io client session ready handler failed', error),
        );

        this.#runtime._invokeSessionReadyHandlers();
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

    #sendPacket(packet: WsIoPacket) {
        this.#ws.send(toWsIoWebSocketData(this.#runtime._config.packetCodec.encode(packet)));
    }

    #stopEventDispatch() {
        this.#eventDispatchAbortController.abort();
        this.#eventQueue.closeAndClear();
    }

    // Internal getters
    get _reachedReady() {
        return this.#reachedReady;
    }

    get _isCreated() {
        return this.#status.is(SessionStatus.Created);
    }

    // Internal methods
    async _cleanup() {
        this.#status.store(SessionStatus.Closing);

        this.#stopEventDispatch();
        await this.#eventDispatchPromise;

        if (this.#initPacketTimer) clearTimeout(this.#initPacketTimer);
        if (this.#pingIntervalTimer) clearInterval(this.#pingIntervalTimer);
        if (this.#readyPacketTimer) clearTimeout(this.#readyPacketTimer);

        try {
            await waitWithTimeout(
                this.#runtime._config.onSessionCloseHandlerTimeout,
                this.#runtime._config.onSessionCloseHandler?.(this),
            );
        } catch {
            // Ignore cleanup hook failures so runtime shutdown/reconnect can make progress.
        } finally {
            this.#status.store(SessionStatus.Closed);
        }

        this.#runtime._invokeSessionCloseHandlers();
    }

    _close() {
        switch (this.#status.get()) {
            case SessionStatus.Closed:
            case SessionStatus.Closing:
                return;
            default: this.#status.store(SessionStatus.Closing);
        }

        this.#stopEventDispatch();

        this.#closeWebSocket();
    }

    _emitEventData(data: WsIoEncodedPacketData) {
        this.#status.ensure(SessionStatus.Ready, (status) => `Cannot emit event data in invalid status: ${status}`);
        // send() silently drops data once closing starts; throwing keeps the packet for the next session
        if (this.#ws.readyState !== webSocketOpenState) throw new Error('WebSocket is not open');
        this.#ws.send(toWsIoWebSocketData(data));
        return true;
    }

    // Public getters
    get client() {
        return this.#runtime._client;
    }

    get isReady() {
        return this.#status.is(SessionStatus.Ready);
    }
}

function toWsIoWebSocketData(data: WsIoEncodedPacketData): WsIoWebSocketData {
    if (data instanceof ArrayBuffer) return data;
    if (data.buffer instanceof ArrayBuffer) {
        return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    }

    return Uint8Array.from(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
}
