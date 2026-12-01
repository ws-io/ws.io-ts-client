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
    /** Maximum encoded event size in bytes. An oversized emit throws before queueing. */
    maxOutgoingMessageSize?: number;
    /** Set above reconnectDelay to enable jittered exponential backoff while attempts fail to reach ready. */
    maxReconnectDelay?: number;
    /**
     * To stop reconnecting after a session closes, await `disconnect()` from a `client.onSessionClose` listener.
     * Awaiting or returning it here makes session cleanup wait for itself until `onSessionCloseHandlerTimeout` expires.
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
