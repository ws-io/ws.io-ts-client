import {
    describe,
    it,
} from 'vitest';

import { AsyncQueue } from '../../src/_internals/async-queue';

describe.concurrent('asyncQueue', () => {
    it('should deliver a send to an already waiting receiver', async ({ expect }) => {
        const queue = new AsyncQueue<string>();
        const received = queue.recv();

        queue.send('value');

        await expect(received).resolves.toBe('value');
    });

    it('should keep FIFO order when more values arrive during a partial drain', ({ expect }) => {
        const queue = new AsyncQueue<number>();
        for (let value = 0; value < 100; value++) queue.send(value);
        for (let value = 0; value < 50; value++) expect(queue.recv()).toBe(value);
        for (let value = 100; value < 500; value++) queue.send(value);
        for (let value = 50; value < 500; value++) expect(queue.recv()).toBe(value);
    });

    it('should drop buffered values and stop iteration after close', async ({ expect }) => {
        const queue = new AsyncQueue<number>();
        queue.send(1);
        queue.send(2);
        queue.closeAndClear();

        const values: number[] = [];
        for await (const value of queue) values.push(value);

        expect(values).toStrictEqual([]);
    });

    it('should release pending receivers with null on close and can reopen', async ({ expect }) => {
        const queue = new AsyncQueue<string>();
        const pending = queue.recv();

        queue.closeAndClear();
        await expect(pending).resolves.toBeNull();
        expect(() => queue.send('closed')).toThrow('Queue is closed');

        queue.reopen();
        queue.send('open');
        expect(queue.recv()).toBe('open');
    });
});
