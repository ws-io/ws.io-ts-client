import type { Promisable } from 'type-fest';

import type { WsIoPacketCodec } from '../core/packet/codecs';
import type { WsIoClientSession } from '../session';

import type {
    DefaultEventsMap,
    EventsMap,
    WsIoSessionReadyInfo,
} from './';

export interface WsIoClientConfig<
    ToServerEvents extends EventsMap<ToServerEvents> = DefaultEventsMap,
    ToClientEvents extends EventsMap<ToClientEvents> = DefaultEventsMap,
> {
    connectTimeout?: number;
    disconnectTimeout?: number;
    initHandler?: (session: WsIoClientSession<ToServerEvents, ToClientEvents>, data?: unknown) => Promisable<unknown>;
    initHandlerTimeout?: number;
    initPacketTimeout?: number;
    /** Byte limit including the event key and envelope. Oversized emits throw before queueing. */
    maxOutgoingMessageSize?: number;
    /** Set above reconnectDelay for jittered exponential backoff across consecutive attempts that fail to reach ready. */
    maxReconnectDelay?: number;
    /**
     * Runs only for sessions whose WebSocket opened; failed connection attempts do not invoke it.
     * To stop reconnecting after a session closes, await `disconnect()` in a `client.onSessionClose` listener.
     * Awaiting or returning it here blocks cleanup until `onSessionCloseHandlerTimeout` expires.
     */
    onSessionCloseHandler?: (session: WsIoClientSession<ToServerEvents, ToClientEvents>) => Promisable<void>;
    onSessionCloseHandlerTimeout?: number;
    onSessionReadyHandler?: (
        session: WsIoClientSession<ToServerEvents, ToClientEvents>,
        info: WsIoSessionReadyInfo,
    ) => Promisable<void>;
    packetCodec?: WsIoPacketCodec;
    pingInterval?: number;
    readyPacketTimeout?: number;
    reconnectDelay?: number;
    requestPath?: string;
}
