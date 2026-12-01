import {
    afterEach,
    beforeEach,
    describe,
    it,
    vi,
} from 'vitest';

import { waitWithTimeout } from '../../src/_internals/timing';

describe('waitWithTimeout', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('should reject a pending operation at the deadline', async ({ expect }) => {
        await Promise.all([
            expect(waitWithTimeout(10, new Promise(() => {}))).rejects.toThrow('Timed out after 10ms'),
            vi.advanceTimersByTimeAsync(10),
        ]);
    });

    it('should cancel the timeout when a rejected operation settles first', async ({ expect }) => {
        const failure = new Error('operation failed');
        await expect(waitWithTimeout(10, Promise.reject(failure))).rejects.toBe(failure);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('should resolve an already aborted wait without scheduling a timer', async ({ expect }) => {
        const signal = AbortSignal.abort();
        const wait = waitWithTimeout(10, new Promise(() => {}), signal);

        expect(vi.getTimerCount()).toBe(0);
        await expect(wait).resolves.toBeUndefined();
    });

    it('should cancel a pending timeout when the signal aborts', async ({ expect }) => {
        const controller = new AbortController();
        const wait = waitWithTimeout(10, new Promise(() => {}), controller.signal);

        expect(vi.getTimerCount()).toBe(1);
        controller.abort();
        await expect(wait).resolves.toBeUndefined();
        expect(vi.getTimerCount()).toBe(0);
    });
});
