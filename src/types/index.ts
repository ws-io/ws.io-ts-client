// Self-referential so interface-declared maps qualify without an index signature
export type EventsMap<T> = { [K in keyof T]: (...args: never[]) => unknown };

export interface DefaultEventsMap {
    [event: string]: (...args: unknown[]) => void;
}

export interface WsIoSessionReadyInfo {
    // True once an earlier session of the same connect() call reached ready; disconnect() then connect() starts over,
    // matching socket.io's reconnect event and SignalR's onreconnected
    readonly isReconnect: boolean;
}
