import { vi } from 'vitest';

import {
    WsIoPacket,
    WsIoPacketType,
} from '../../src/core/packet';
import type {
    WsIoEncodedPacketData,
    WsIoPacketCodec,
} from '../../src/core/packet/codecs';
import { wsIoPacketMsgpackCodec } from '../../src/core/packet/codecs/msgpack';

export class FakeWebSocket {
    static readonly instances: FakeWebSocket[] = [];

    readonly sent: WsIoEncodedPacketData[] = [];

    readonly close = vi.fn(() => {
        if (this.autoClose) this.emitClose();
    });

    readonly send = vi.fn((data: WsIoEncodedPacketData) => {
        this.sent.push(data);
    });

    autoClose = true;
    binaryType = '';
    readyState = 0;
    onclose: ((event: CloseEvent) => unknown) | null = null;
    onmessage: ((event: MessageEvent<WsIoEncodedPacketData>) => Promise<void>) | null = null;
    onopen: ((event: Event) => unknown) | null = null;

    constructor(readonly url?: URL) {
        FakeWebSocket.instances.push(this);
    }

    emitClose() {
        this.readyState = 3;
        this.onclose?.({} as CloseEvent);
    }

    emitMessage(data: WsIoEncodedPacketData): Promise<void> | undefined {
        return this.onmessage?.(new MessageEvent('message', { data }));
    }

    emitOpen() {
        this.readyState = 1;
        this.onopen?.({} as Event);
    }

    static reset() {
        FakeWebSocket.instances.length = 0;
    }
}

export async function beginHandshake(ws: FakeWebSocket) {
    ws.emitOpen();
    await ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
}

export async function completeHandshake(ws: FakeWebSocket) {
    await beginHandshake(ws);
    await ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
}

export function decodeSentPackets(ws: FakeWebSocket, codec: WsIoPacketCodec) {
    return ws.sent.map((data) => codec.decode(data));
}

export async function waitFor(predicate: () => boolean) {
    for (let index = 0; index < 50; index++) {
        if (predicate()) return;
        await new Promise<void>((resolve) => void setTimeout(resolve, 0));
    }

    throw new Error('Timed out waiting for condition');
}
