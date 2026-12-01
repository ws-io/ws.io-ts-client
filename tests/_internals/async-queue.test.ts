import {
    describe,
    it,
} from 'vitest';

import { AsyncQueue } from '../../src/_internals/async-queue';

describe.concurrent('asyncQueue', () => {
    it('should deliver each send to waiting receivers in order', async ({ expect }) => {
        const queue = new AsyncQueue<string>();
        const first = queue.recv();
        const second = queue.recv();

        queue.send('first');
        queue.send('second');

        await expect(first).resolves.toBe('first');
        await expect(second).resolves.toBe('second');
    });

    it('should keep FIFO order when more values arrive during a partial drain', ({ expect }) => {
        const queue = new AsyncQueue<number>();
        for (let value = 0; value < 100; value++) queue.send(value);
        for (let value = 0; value < 50; value++) expect(queue.recv()).toBe(value);
        for (let value = 100; value < 500; value++) queue.send(value);
        for (let value = 50; value < 500; value++) expect(queue.recv()).toBe(value);
    });

    it('should discard partially drained buffers on close and start fresh when reopened', async ({ expect }) => {
        const queue = new AsyncQueue<number>();
        for (let value = 0; value < 300; value++) queue.send(value);
        const iterator = queue[Symbol.asyncIterator]();
        await expect(iterator.next()).resolves.toStrictEqual({
            done: false,
            value: 0,
        });

        queue.closeAndClear();
        await expect(iterator.next()).resolves.toMatchObject({ done: true });

        queue.reopen();
        queue.send(300);
        expect(queue.recv()).toBe(300);
    });

    it('should release pending receivers with null on close and can reopen', async ({ expect }) => {
        const queue = new AsyncQueue<string>();
        const first = queue.recv();
        const second = queue.recv();

        queue.closeAndClear();
        await expect(first).resolves.toBeNull();
        await expect(second).resolves.toBeNull();
        expect(() => queue.send('closed')).toThrow('Queue is closed');

        queue.reopen();
        queue.send('open');
        expect(queue.recv()).toBe('open');
    });
});
