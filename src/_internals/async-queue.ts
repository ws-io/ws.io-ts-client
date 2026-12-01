import type { Promisable } from 'type-fest';
import Queue from 'yocto-queue';

// Fixed-size chunks share queue nodes across buffered packets and bound the cost of growing an array.
const chunkSize = 128;

export class AsyncQueue<T> {
    readonly #chunks = new Queue<Array<T | undefined>>();
    readonly #resolvers = new Queue<((value: Promisable<null | T>) => void)>();
    #closed = false;
    #offset = 0;
    #tail: Array<T | undefined> = [];

    async* [Symbol.asyncIterator]() {
        while (true) {
            const value = await this.recv();
            if (value === null) break;
            yield value;
        }
    }

    closeAndClear() {
        this.#closed = true;
        this.#chunks.clear();
        this.#offset = 0;
        this.#tail.length = 0;
        for (const resolver of this.#resolvers.drain()) resolver(null);
    }

    recv(): Promisable<null | T> {
        const head = this.#chunks.peek() ?? this.#tail;
        if (head.length) {
            const value = head[this.#offset]!;
            head[this.#offset++] = undefined;
            if (this.#offset === head.length) {
                if (head === this.#tail) this.#tail.length = 0;
                else this.#chunks.dequeue();

                this.#offset = 0;
            }

            return value;
        }

        if (this.#closed) return null;
        return new Promise<null | T>((resolve) => void this.#resolvers.enqueue(resolve));
    }

    reopen() {
        this.#closed = false;
    }

    send(value: T) {
        if (this.#closed) throw new Error('Queue is closed');
        const resolver = this.#resolvers.dequeue();
        if (resolver) {
            resolver(value);
            return;
        }

        this.#tail.push(value);
        if (this.#tail.length === chunkSize) {
            this.#chunks.enqueue(this.#tail);
            this.#tail = [];
        }
    }
}
