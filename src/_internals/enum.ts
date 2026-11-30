import { objectEntries } from 'ts-extras';
import type { ValueOf } from 'type-fest';

export function getEnumNumberValues<T extends object>(enumObject: T): Array<Extract<ValueOf<T>, number>> {
    return getEnumValues(enumObject).filter((value): value is Extract<ValueOf<T>, number> => typeof value === 'number');
}

export function getEnumValues<T extends object>(enumObject: T): Array<ValueOf<T>> {
    const entries = objectEntries(enumObject) as Array<[string, ValueOf<T>]>;
    // Numeric enums also emit reverse mappings keyed by the numeric value
    const hasNumberValues = entries.some(([, value]) => typeof value === 'number');
    return entries.filter(([key]) => !hasNumberValues || Number.isNaN(Number(key))).map(([, value]) => value);
}
