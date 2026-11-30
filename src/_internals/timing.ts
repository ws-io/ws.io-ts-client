import type { Promisable } from 'type-fest';

// Removes its abort listener once `promise` settles, so a long-lived signal does not keep a reaction per call
export async function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T | undefined> {
    if (signal.aborted) return undefined;
    let onAbort: (() => void) | undefined;
    const aborted = new Promise<undefined>((resolve) => {
        onAbort = () => resolve(undefined);
        signal.addEventListener('abort', onAbort, { once: true });
    });

    try {
        return await Promise.race([
            promise,
            aborted,
        ]);
    } finally {
        if (onAbort) signal.removeEventListener('abort', onAbort);
    }
}

// Resolves to undefined once `signal` aborts, so an abandoned wait does not keep its timer pending
export async function waitWithTimeout<T>(
    timeoutMs: number,
    value: Promisable<T>,
    signal?: AbortSignal,
): Promise<T | undefined> {
    let onAbort: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        return await Promise.race([
            value,
            new Promise<undefined>((resolve, reject) => {
                if (signal?.aborted) {
                    resolve(undefined);
                    return;
                }

                timer = setTimeout(() => reject(new Error(`Timed out after ${timeoutMs}ms`)), timeoutMs);
                onAbort = () => resolve(undefined);
                signal?.addEventListener('abort', onAbort, { once: true });
            }),
        ]);
    } finally {
        clearTimeout(timer);
        if (onAbort) signal?.removeEventListener('abort', onAbort);
    }
}
