// Accept event interfaces without requiring a string index signature.
export type EventsMap<T> = { [K in keyof T]: (...args: never[]) => unknown };

export interface DefaultEventsMap {
    [event: string]: (...args: unknown[]) => void;
}

export interface WsIoSessionReadyInfo {
    /** True when an earlier session of the same connect() call reached ready. */
    readonly isReconnect: boolean;
}
