import {
    afterEach,
    describe,
    it,
    vi,
} from 'vitest';

import { WsIoClientRuntime } from '../src/_internals/runtime';
import {
    WsIoPacket,
    WsIoPacketType,
} from '../src/core/packet';
import type {
    WsIoEncodedPacketData,
    WsIoPacketCodec,
} from '../src/core/packet/codecs';
import { wsIoPacketCborCodec } from '../src/core/packet/codecs/cbor';
import { wsIoPacketMsgpackCodec } from '../src/core/packet/codecs/msgpack';

class FakeRuntimeWebSocket {
    static readonly instances: FakeRuntimeWebSocket[] = [];

    readonly sent: unknown[] = [];
    binaryType = '';
    readyState = 0;
    onclose: ((event: CloseEvent) => unknown) | null = null;
    onmessage: ((event: MessageEvent) => unknown) | null = null;
    onopen: ((event: Event) => unknown) | null = null;

    constructor(readonly url: URL) {
        FakeRuntimeWebSocket.instances.push(this);
    }

    readonly close = vi.fn(() => {
        this.onclose?.({} as CloseEvent);
    });

    readonly send = vi.fn((data: unknown) => {
        this.sent.push(data);
    });

    emitMessage(data: WsIoEncodedPacketData) {
        this.onmessage?.({ data } as MessageEvent);
    }

    emitOpen() {
        this.readyState = 1;
        this.onopen?.({} as Event);
    }

    static reset() {
        FakeRuntimeWebSocket.instances.length = 0;
    }
}

function decodeSentPackets(ws: FakeRuntimeWebSocket, codec: WsIoPacketCodec) {
    return ws.sent.map((data) => codec.decode(data as WsIoEncodedPacketData));
}

async function flushMicrotasks() {
    await Promise.resolve();
    await Promise.resolve();
}

async function waitFor(predicate: () => boolean) {
    for (let index = 0; index < 50; index++) {
        if (predicate()) return;
        await flushMicrotasks();
    }
}

describe('wsIoClientRuntime', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        FakeRuntimeWebSocket.reset();
    });

    it('should connect to configured requestPath while preserving namespace in query', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeRuntimeWebSocket);
        const runtime = new WsIoClientRuntime(
            {} as never,
            'ws://example.test/app//namespace//?token=a%26b&namespace=ignored',
            { requestPath: '/custom//ws/' },
        );

        await runtime._connect();

        const url = FakeRuntimeWebSocket.instances[0]!.url;
        expect(url.toString()).toBe('ws://example.test/custom/ws?token=a%26b&namespace=%2Fapp%2Fnamespace');
        expect(FakeRuntimeWebSocket.instances[0]!.binaryType).toBe('arraybuffer');

        await runtime._disconnect();
    });

    it('should flush queued emits after session ready wakes the send loop', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeRuntimeWebSocket);
        const runtime = new WsIoClientRuntime(
            {} as never,
            'ws://example.test/app',
            {},
        );

        await runtime._connect();
        runtime._emit('queued-event', ['payload']);

        const ws = FakeRuntimeWebSocket.instances[0]!;
        ws.emitOpen();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
        await flushMicrotasks();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
        await waitFor(() => decodeSentPackets(ws, wsIoPacketMsgpackCodec)
            .some((packet) => packet.key === 'queued-event'));

        const eventPacket = decodeSentPackets(ws, wsIoPacketMsgpackCodec)
            .find((packet) => packet.key === 'queued-event');

        expect(eventPacket?.type).toBe(WsIoPacketType.Event);
        expect(wsIoPacketMsgpackCodec.decodeData(eventPacket!.data!)).toStrictEqual(['payload']);

        await runtime._disconnect();
    });

    it('should run session ready listeners on every ready and immediately only when requested', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeRuntimeWebSocket);
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const client = {} as never;
        const runtime = new WsIoClientRuntime(client, 'ws://example.test/app', { reconnectDelay: 0 });
        const handshake = async (ws: FakeRuntimeWebSocket) => {
            ws.emitOpen();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
            await flushMicrotasks();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
            await flushMicrotasks();
        };

        try {
            const error = new Error('listener failed');
            const failingListener = vi.fn(async () => {
                throw error;
            });

            const earlyListener = vi.fn(() => {});
            const removedListener = vi.fn(() => {});
            runtime._onSessionReady(failingListener);
            runtime._onSessionReady(earlyListener, true);
            const removeListener = runtime._onSessionReady(removedListener);
            expect(earlyListener).not.toHaveBeenCalled();

            await runtime._connect();
            await handshake(FakeRuntimeWebSocket.instances[0]!);
            expect(earlyListener).toHaveBeenCalledExactlyOnceWith(client);
            expect(removedListener).toHaveBeenCalledOnce();
            await vi.waitFor(
                () => expect(errorSpy).toHaveBeenCalledWith('ws.io client session ready listener failed', error),
            );

            const immediateListener = vi.fn(() => {});
            const lazyListener = vi.fn(() => {});
            runtime._onSessionReady(immediateListener, true);
            runtime._onSessionReady(lazyListener);
            expect(immediateListener).toHaveBeenCalledExactlyOnceWith(client);
            expect(lazyListener).not.toHaveBeenCalled();

            removeListener();
            FakeRuntimeWebSocket.instances[0]!.close();
            await vi.waitFor(() => expect(FakeRuntimeWebSocket.instances).toHaveLength(2));
            await handshake(FakeRuntimeWebSocket.instances[1]!);

            expect(failingListener).toHaveBeenCalledTimes(2);
            expect(earlyListener).toHaveBeenCalledTimes(2);
            expect(immediateListener).toHaveBeenCalledTimes(2);
            expect(lazyListener).toHaveBeenCalledOnce();
            expect(removedListener).toHaveBeenCalledOnce();
        } finally {
            errorSpy.mockRestore();
            await runtime._disconnect();
        }
    });

    it('should run session close listeners for each closed session until removed', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeRuntimeWebSocket);
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const client = {} as never;
        const runtime = new WsIoClientRuntime(client, 'ws://example.test/app', { reconnectDelay: 0 });

        try {
            const error = new Error('listener failed');
            const failingListener = vi.fn(async () => {
                throw error;
            });

            const listener = vi.fn(() => {});
            const removedListener = vi.fn(() => {});
            runtime._onSessionClose(failingListener);
            runtime._onSessionClose(listener);
            const removeListener = runtime._onSessionClose(removedListener);

            await runtime._connect();
            FakeRuntimeWebSocket.instances[0]!.close();
            await vi.waitFor(() => expect(listener).toHaveBeenCalledExactlyOnceWith(client));
            expect(removedListener).toHaveBeenCalledOnce();
            await vi.waitFor(
                () => expect(errorSpy).toHaveBeenCalledWith('ws.io client session close listener failed', error),
            );

            removeListener();
            await vi.waitFor(() => expect(FakeRuntimeWebSocket.instances).toHaveLength(2));
            await runtime._disconnect();

            expect(failingListener).toHaveBeenCalledTimes(2);
            expect(listener).toHaveBeenCalledTimes(2);
            expect(removedListener).toHaveBeenCalledOnce();
        } finally {
            errorSpy.mockRestore();
            await runtime._disconnect();
        }
    });

    it.for([
        [
            'cbor',
            wsIoPacketCborCodec,
        ],
        [
            'msgpack',
            wsIoPacketMsgpackCodec,
        ],
    ] as const)('should roundtrip %s packets through runtime and websocket transport', async ([_name, codec], { expect }) => {
        vi.stubGlobal('WebSocket', FakeRuntimeWebSocket);
        const eventHandler = vi.fn(() => {});
        const runtime = new WsIoClientRuntime(
            {} as never,
            'ws://example.test/app',
            {
                initHandler: () => ['client-init'],
                packetCodec: codec,
            },
        );

        runtime._eventHandlers.set(
            'serverEvent',
            new Map([
                [
                    0,
                    eventHandler,
                ],
            ]),
        );

        await runtime._connect();

        const ws = FakeRuntimeWebSocket.instances[0]!;
        ws.emitOpen();
        ws.emitMessage(codec.encode(WsIoPacket.newInit(codec.encodeData(['server-init']))));
        await waitFor(() => decodeSentPackets(ws, codec).some((packet) => packet.type === WsIoPacketType.Init));

        const initResponse = decodeSentPackets(ws, codec).find((packet) => packet.type === WsIoPacketType.Init);
        expect(codec.decodeData(initResponse!.data!)).toStrictEqual(['client-init']);

        ws.emitMessage(codec.encode({ type: WsIoPacketType.Ready }));
        await waitFor(() => runtime._isSessionReady);

        ws.emitMessage(codec.encode(
            WsIoPacket.newEvent('serverEvent', codec.encodeData(['server-payload'])),
        ));

        await waitFor(() => eventHandler.mock.calls.length === 1);
        expect(eventHandler).toHaveBeenCalledWith('server-payload');

        runtime._emit('clientEvent', ['client-payload']);
        await waitFor(() => decodeSentPackets(ws, codec).some((packet) => packet.key === 'clientEvent'));

        const eventPacket = decodeSentPackets(ws, codec).find((packet) => packet.key === 'clientEvent');
        expect(codec.decodeData(eventPacket!.data!)).toStrictEqual(['client-payload']);

        await runtime._disconnect();
    });

    it('should dispatch events whose names match Object.prototype keys', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeRuntimeWebSocket);
        const runtime = new WsIoClientRuntime({} as never, 'ws://example.test/app');
        // Built from entries: a `__proto__` key in an object literal would set the prototype instead
        const handlers = new Map([
            '__proto__',
            'constructor',
            'toString',
        ].map((event) => [
            event,
            vi.fn((_value: unknown) => {}),
        ]));

        for (const [event, handler] of handlers) runtime._on(event, handler);
        await runtime._connect();
        const ws = FakeRuntimeWebSocket.instances[0]!;
        ws.emitOpen();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
        await flushMicrotasks();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
        await waitFor(() => runtime._isSessionReady);

        for (const event of handlers.keys()) {
            ws.emitMessage(wsIoPacketMsgpackCodec.encode(
                WsIoPacket.newEvent(event, wsIoPacketMsgpackCodec.encodeData([event])),
            ));
        }

        await waitFor(() => [...handlers.values()].every((handler) => handler.mock.calls.length === 1));
        for (const [event, handler] of handlers) expect(handler).toHaveBeenCalledWith(event);
        expect(runtime._isSessionReady).toBe(true);

        await runtime._disconnect();
    });

    it('should remove only the registration whose returned off function is called', ({ expect }) => {
        const runtime = new WsIoClientRuntime({} as never, 'ws://example.test/app');
        const first = () => {};
        const second = () => {};
        const offFirst = runtime._on('event', first);
        runtime._on('event', second);

        offFirst();
        offFirst();
        expect([...runtime._eventHandlers.get('event')!.values()]).toStrictEqual([second]);

        runtime._off('event');
        const offStale = runtime._on('stale', first);
        runtime._off('stale');
        runtime._on('stale', second);
        offStale();
        expect([...runtime._eventHandlers.get('stale')!.values()]).toStrictEqual([second]);
    });

    it('should keep an emit made while the socket is closing for the next session', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeRuntimeWebSocket);
        const runtime = new WsIoClientRuntime({} as never, 'ws://example.test/app', { reconnectDelay: 0 });
        const handshake = async (ws: FakeRuntimeWebSocket) => {
            ws.emitOpen();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
            await flushMicrotasks();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
            await waitFor(() => runtime._isSessionReady);
        };

        await runtime._connect();
        try {
            const first = FakeRuntimeWebSocket.instances[0]!;
            await handshake(first);
            first.readyState = 2;
            runtime._emit('event', ['kept']);
            await flushMicrotasks();
            first.close();

            await vi.waitFor(() => expect(FakeRuntimeWebSocket.instances).toHaveLength(2));
            const second = FakeRuntimeWebSocket.instances[1]!;
            await handshake(second);
            await waitFor(() => decodeSentPackets(second, wsIoPacketMsgpackCodec).some((packet) => packet.key === 'event'));

            expect(decodeSentPackets(first, wsIoPacketMsgpackCodec).some((packet) => packet.key === 'event')).toBe(false);
            expect(decodeSentPackets(second, wsIoPacketMsgpackCodec).filter((packet) => packet.key === 'event')).toHaveLength(1);
        } finally {
            await runtime._disconnect();
        }
    });

    it('should finish disconnect when called in the same tick as an emit before the session is ready', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeRuntimeWebSocket);
        const runtime = new WsIoClientRuntime({} as never, 'ws://example.test/app');
        await runtime._connect();

        runtime._emit('event', ['pending']);
        await expect(runtime._disconnect()).resolves.toBeUndefined();
    });

    it('should reject emits whose encoded packet exceeds maxOutgoingMessageSize', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeRuntimeWebSocket);
        const runtime = new WsIoClientRuntime({} as never, 'ws://example.test/app', { maxOutgoingMessageSize: 64 });
        await runtime._connect();
        try {
            expect(() => runtime._emit('event', ['x'.repeat(64)])).toThrow(RangeError);
            expect(() => runtime._emit('event', ['small'])).not.toThrow();
        } finally {
            await runtime._disconnect();
        }
    });
});
