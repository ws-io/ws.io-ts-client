import type { SetOptional } from 'type-fest';

import type {
    DefaultEventsMap,
    EventsMap,
} from '../types';
import type { WsIoClientConfig } from '../types/config';

export type ResolvedWsIoClientConfig<
    ToServerEvents extends EventsMap<ToServerEvents> = DefaultEventsMap,
    ToClientEvents extends EventsMap<ToClientEvents> = DefaultEventsMap,
> = SetOptional<
    Required<WsIoClientConfig<ToServerEvents, ToClientEvents>>,
    'initHandler' | 'maxReconnectDelay' | 'onSessionCloseHandler' | 'onSessionReadyHandler'
>;
