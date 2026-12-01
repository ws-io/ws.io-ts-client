import type { Promisable } from 'type-fest';

import { WsIoClientRuntime } from './_internals/runtime';
import type { SessionHandler } from './_internals/runtime';
import { invokeAndWait } from './_internals/timing';
import type {
    DefaultEventsMap,
    EventsMap,
    WsIoSessionReadyInfo,
} from './types';
import type { WsIoClientConfig } from './types/config';

type EventKey<T> = Extract<keyof T, string> | (string & {});

export class WsIoClient<
    ToServerEvents extends EventsMap<ToServerEvents> = DefaultEventsMap,
    ToClientEvents extends EventsMap<ToClientEvents> = DefaultEventsMap,
> {
    readonly #runtime: WsIoClientRuntime<ToServerEvents, ToClientEvents>;

    constructor(url: string | URL, config?: WsIoClientConfig<ToServerEvents, ToClientEvents>) {
        this.#runtime = new WsIoClientRuntime(this, url, config);
    }

    get isSessionReady() {
        return this.#runtime._isSessionReady;
    }

    async connect() {
        return await this.#runtime._connect();
    }

    async disconnect() {
        return await this.#runtime._disconnect();
    }

    emit<E extends EventKey<ToServerEvents>>(
        event: E,
        ...params: E extends keyof ToServerEvents ? Parameters<ToServerEvents[E]> : unknown[]
    ) {
        assertEventKey(event);
        this.#runtime._emit(event, params.length ? params : undefined);
    }

    on<E extends EventKey<ToClientEvents>>(
        event: E,
        callback: E extends keyof ToClientEvents ? ToClientEvents[E] : (...args: unknown[]) => unknown,
    ) {
        assertEventKey(event);
        return this.#runtime._on(event, callback);
    }

    off(event: EventKey<ToClientEvents>) {
        assertEventKey(event);
        this.#runtime._off(event);
    }

    onSessionClose(handler: (client: this) => Promisable<void>) {
        return this.#runtime._onSessionClose(handler as SessionHandler<ToServerEvents, ToClientEvents>);
    }

    onSessionReady(
        handler: (client: this, info: WsIoSessionReadyInfo) => Promisable<void>,
        options?: { immediate?: boolean },
    ) {
        return this.#runtime._onSessionReady(
            // eslint-disable-next-line kikiutils/promise-function-async -- Another async frame would keep the client reachable.
            () => invokeAndWait(() => handler(this, { isReconnect: this.#runtime._hasPriorReadySession })),
            options?.immediate,
        );
    }
}

function assertEventKey(event: unknown): asserts event is string {
    if (typeof event !== 'string') throw new TypeError('Event must be a string');
    if (!event) throw new TypeError('Event key cannot be empty');
}
