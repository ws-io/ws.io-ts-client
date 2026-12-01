import type { Promisable } from 'type-fest';

export async function invokeAndWait<T>(invoke: (() => Promisable<T>) | undefined) {
    const task = invoke!();
    // eslint-disable-next-line no-useless-assignment -- Release the callback's captured values before awaiting.
    invoke = undefined;
    return await task;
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
