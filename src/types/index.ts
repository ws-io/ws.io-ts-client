// Self-referential so interface-declared maps qualify without an index signature
export type EventsMap<T> = { [K in keyof T]: (...args: never[]) => unknown };

export interface DefaultEventsMap {
    [event: string]: (...args: unknown[]) => void;
}
