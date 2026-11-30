import { vi } from 'vitest';

import type {
    WsIoEncodedPacketData,
    WsIoPacketCodec,
} from '../../src/core/packet/codecs';

export class FakeWebSocket {
    static readonly instances: FakeWebSocket[] = [];

    readonly sent: unknown[] = [];

    readonly close = vi.fn(() => {
        if (this.autoClose) this.emitClose();
    });

    readonly send = vi.fn((data: unknown) => {
        this.sent.push(data);
    });

    autoClose = true;
    binaryType = '';
    readyState = 0;
    onclose: ((event: CloseEvent) => unknown) | null = null;
    onmessage: ((event: MessageEvent) => unknown) | null = null;
    onopen: ((event: Event) => unknown) | null = null;

    constructor(readonly url?: URL) {
        FakeWebSocket.instances.push(this);
    }

    emitClose() {
        this.readyState = 3;
        this.onclose?.({} as CloseEvent);
    }

    emitMessage(data: WsIoEncodedPacketData) {
        this.onmessage?.({ data } as MessageEvent);
    }

    emitOpen() {
        this.readyState = 1;
        this.onopen?.({} as Event);
    }

    static reset() {
        FakeWebSocket.instances.length = 0;
    }
}

export function decodeSentPackets(ws: FakeWebSocket, codec: WsIoPacketCodec) {
    return ws.sent.map((data) => codec.decode(data as WsIoEncodedPacketData));
}

export async function flushMicrotasks() {
    await Promise.resolve();
    await Promise.resolve();
}

export async function waitFor(predicate: () => boolean) {
    for (let index = 0; index < 50; index++) {
        if (predicate()) return;
        await new Promise<void>((resolve) => void setTimeout(resolve, 0));
    }

    throw new Error('Timed out waiting for condition');
}
