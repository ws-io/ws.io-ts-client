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
    // Encoded event packets above this many bytes make emit throw instead of being dropped by the server
    maxOutgoingMessageSize?: number;
    // Enables jittered backoff: after n consecutive attempts without a ready session, waits a random
    // delay between reconnectDelay and reconnectDelay × 2^(n-1), capped at this value
    maxReconnectDelay?: number;
    /**
     * Runs once during session cleanup. Awaiting or returning `session.client.disconnect()` here
     * makes cleanup wait for itself until `onSessionCloseHandlerTimeout` expires.
     * To stop reconnection after a session closes, call `disconnect()` from a `client.onSessionClose` listener.
     */
    onSessionCloseHandler?: (session: WsIoClientSession<ToServerEvents, ToClientEvents>) => Promisable<void>;
    onSessionCloseHandlerTimeout?: number;
    // Runs once per session on ready, including after reconnects; use client.onSessionReady for more listeners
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
