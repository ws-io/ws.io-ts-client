import {
    describe,
    it,
    vi,
} from 'vitest';

import { waitWithTimeout } from '../../src/_internals/timing';

describe('waitWithTimeout', () => {
    it('should reject waitWithTimeout when the operation does not settle in time', async ({ expect }) => {
        vi.useFakeTimers();
        try {
            await Promise.all([
                expect(waitWithTimeout(10, new Promise(() => {}))).rejects.toThrow('Timed out after 10ms'),
                vi.advanceTimersByTimeAsync(10),
            ]);
        } finally {
            vi.useRealTimers();
        }
    });
});
