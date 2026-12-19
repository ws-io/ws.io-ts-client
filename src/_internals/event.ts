export type EventKey<T> = Extract<keyof T, string> | (string & {});

export function assertEventKey(event: unknown): asserts event is string {
    if (typeof event !== 'string') throw new TypeError('Event must be a string');
    if (!event) throw new TypeError('Event key cannot be empty');
}
