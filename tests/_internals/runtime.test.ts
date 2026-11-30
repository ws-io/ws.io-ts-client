import {
    afterEach,
    describe,
    it,
    vi,
} from 'vitest';

import { WsIoClient } from '../../src';
import { WsIoClientRuntime } from '../../src/_internals/runtime';
import {
    WsIoPacket,
    WsIoPacketType,
} from '../../src/core/packet';
import { wsIoPacketCborCodec } from '../../src/core/packet/codecs/cbor';
import { wsIoPacketMsgpackCodec } from '../../src/core/packet/codecs/msgpack';
import {
    decodeSentPackets,
    FakeWebSocket,
    flushMicrotasks,
    waitFor,
} from '../_helpers/websocket';

describe('wsIoClientRuntime', () => {
    afterEach(() => {
        FakeWebSocket.reset();
        vi.useRealTimers();
    });

    it('should connect to configured requestPath while preserving namespace in query', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeWebSocket);
        const runtime = new WsIoClientRuntime(
            {} as never,
            'ws://example.test/app//namespace//?token=a%26b&namespace=ignored',
            { requestPath: '/custom//ws/' },
        );

        await runtime._connect();

        const url = FakeWebSocket.instances[0]!.url;
        expect(url!.toString()).toBe('ws://example.test/custom/ws?token=a%26b&namespace=%2Fapp%2Fnamespace');
        expect(FakeWebSocket.instances[0]!.binaryType).toBe('arraybuffer');

        await runtime._disconnect();
    });

    it.for([
        [
            'http://example.test/app',
            'ws://example.test/ws.io?namespace=%2Fapp',
        ],
        [
            'https://example.test/app',
            'wss://example.test/ws.io?namespace=%2Fapp',
        ],
        [
            '/app',
            'wss://page.test:8443/ws.io?namespace=%2Fapp',
        ],
        [
            'app?token=a%23b',
            'wss://page.test:8443/ws.io?token=a%23b&namespace=%2Fdir%2Fapp',
        ],
    ] as const)('should resolve %s like the browser WebSocket constructor', async ([input, expected], { expect }) => {
        vi.stubGlobal('location', new URL('https://page.test:8443/dir/page?query=1'));
        vi.stubGlobal('WebSocket', FakeWebSocket);
        const runtime = new WsIoClientRuntime({} as never, input);

        await runtime._connect();
        try {
            expect(FakeWebSocket.instances[0]!.url!.toString()).toBe(expected);
        } finally {
            await runtime._disconnect();
        }
    });

    it('should leave a caller-provided URL object unchanged', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeWebSocket);
        const url = new URL('http://example.test/app?token=1');
        const runtime = new WsIoClientRuntime({} as never, url);

        await runtime._connect();
        try {
            expect(url.toString()).toBe('http://example.test/app?token=1');
            expect(FakeWebSocket.instances[0]!.url!.toString()).toBe('ws://example.test/ws.io?token=1&namespace=%2Fapp');
        } finally {
            await runtime._disconnect();
        }
    });

    it('should flush queued emits after session ready wakes the send loop', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeWebSocket);
        const runtime = new WsIoClientRuntime(
            {} as never,
            'ws://example.test/app',
            {},
        );

        await runtime._connect();
        runtime._emit('queued-event', ['payload']);

        const ws = FakeWebSocket.instances[0]!;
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

    it('should distinguish omitted event data from an explicit MessagePack nil argument', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeWebSocket);
        const client = new WsIoClient('ws://example.test/app');
        await client.connect();
        try {
            const ws = FakeWebSocket.instances[0]!;
            ws.emitOpen();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
            await flushMicrotasks();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));

            client.emit('update');
            client.emit('update', undefined);
            client.emit('update', null);
            client.emit('update', { name: undefined });

            const events = () => decodeSentPackets(ws, wsIoPacketMsgpackCodec).filter((packet) => packet.key === 'update');
            await waitFor(() => events().length === 4);
            const [
                omitted,
                explicitUndefined,
                explicitNull,
                nested,
            ] = events();

            const nilArgument = Uint8Array.of(0x91, 0xC0);
            expect(omitted!.data).toBeUndefined();
            expect(explicitUndefined!.data).toStrictEqual(nilArgument);
            expect(explicitNull!.data).toStrictEqual(nilArgument);
            expect(wsIoPacketMsgpackCodec.decodeData(nested!.data!)).toStrictEqual([{ name: null }]);
        } finally {
            await client.disconnect();
        }
    });

    it('should run session ready listeners on every ready and immediately only when requested', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeWebSocket);
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const client = {} as never;
        const hookError = new Error('ready hook failed');
        const runtime = new WsIoClientRuntime(
            client,
            'ws://example.test/app',
            {
                onSessionReadyHandler: async () => {
                    throw hookError;
                },
                reconnectDelay: 0,
            },
        );

        const handshake = async (ws: FakeWebSocket) => {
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
            await handshake(FakeWebSocket.instances[0]!);
            expect(earlyListener).toHaveBeenCalledExactlyOnceWith(client);
            expect(removedListener).toHaveBeenCalledOnce();
            await vi.waitFor(
                () => expect(errorSpy).toHaveBeenCalledWith('ws.io client session ready listener failed', error),
            );

            expect(errorSpy).toHaveBeenCalledWith('ws.io client session ready handler failed', hookError);
            expect(runtime._isSessionReady).toBe(true);

            const immediateListener = vi.fn(() => {});
            const lazyListener = vi.fn(() => {});
            runtime._onSessionReady(immediateListener, true);
            runtime._onSessionReady(lazyListener);
            expect(immediateListener).toHaveBeenCalledExactlyOnceWith(client);
            expect(lazyListener).not.toHaveBeenCalled();

            removeListener();
            FakeWebSocket.instances[0]!.close();
            await vi.waitFor(() => expect(FakeWebSocket.instances).toHaveLength(2));
            await handshake(FakeWebSocket.instances[1]!);

            expect(failingListener).toHaveBeenCalledTimes(2);
            expect(earlyListener).toHaveBeenCalledTimes(2);
            expect(immediateListener).toHaveBeenCalledTimes(2);
            expect(lazyListener).toHaveBeenCalledOnce();
            expect(removedListener).toHaveBeenCalledOnce();
        } finally {
            await runtime._disconnect();
        }
    });

    it('should dispatch ready to the listeners registered before the ready hook', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeWebSocket);
        const calls: string[] = [];
        let removeListener: () => void;
        const client = new WsIoClient(
            'ws://example.test/app',
            {
                onSessionReadyHandler(session, { isReconnect }) {
                    calls.push('hook');
                    if (isReconnect) return;
                    removeListener();
                    session.client.onSessionReady(() => void calls.push('immediate'), { immediate: true });
                    session.client.onSessionReady(() => void calls.push('deferred'));
                },
                reconnectDelay: 0,
            },
        );

        removeListener = client.onSessionReady(() => void calls.push('removed'));
        client.onSessionReady(() => void calls.push('existing'));

        const handshake = async (ws: FakeWebSocket) => {
            ws.emitOpen();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
            await flushMicrotasks();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
        };

        try {
            await client.connect();
            const first = FakeWebSocket.instances[0]!;
            await handshake(first);
            expect(calls).toEqual([
                'hook',
                'immediate',
                'existing',
            ]);

            calls.length = 0;
            first.emitClose();
            await waitFor(() => FakeWebSocket.instances.length === 2);
            await handshake(FakeWebSocket.instances[1]!);
            expect(calls).toEqual([
                'hook',
                'existing',
                'immediate',
                'deferred',
            ]);
        } finally {
            await client.disconnect();
        }
    });

    it('should flag ready sessions after the first of each connect() as reconnects', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeWebSocket);
        const onSessionReadyHandler = vi.fn((_session: unknown, _info: unknown) => {});
        const client = new WsIoClient(
            'ws://example.test/app',
            {
                onSessionReadyHandler,
                reconnectDelay: 0,
            },
        );

        const listener = vi.fn((_client: unknown, _info: unknown) => {});
        client.onSessionReady(listener);
        const handshake = async (ws: FakeWebSocket) => {
            ws.emitOpen();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
            await flushMicrotasks();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
            await flushMicrotasks();
        };

        const readyInfos = () => listener.mock.calls.map(([, info]) => info);
        try {
            await client.connect();
            await handshake(FakeWebSocket.instances[0]!);
            FakeWebSocket.instances[0]!.close();
            await vi.waitFor(() => expect(FakeWebSocket.instances).toHaveLength(2));
            await handshake(FakeWebSocket.instances[1]!);

            const immediateListener = vi.fn((_client: unknown, _info: unknown) => {});
            client.onSessionReady(immediateListener, { immediate: true });
            expect(immediateListener).toHaveBeenCalledExactlyOnceWith(client, { isReconnect: true });

            await client.disconnect();
            await client.connect();
            await handshake(FakeWebSocket.instances[2]!);

            expect(readyInfos()).toStrictEqual([
                { isReconnect: false },
                { isReconnect: true },
                { isReconnect: false },
            ]);

            expect(onSessionReadyHandler.mock.calls.map(([, info]) => info)).toStrictEqual(readyInfos());
        } finally {
            await client.disconnect();
        }
    });

    it('should run session close listeners for each closed session until removed', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeWebSocket);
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
            FakeWebSocket.instances[0]!.close();
            await vi.waitFor(() => expect(listener).toHaveBeenCalledExactlyOnceWith(client));
            expect(removedListener).toHaveBeenCalledOnce();
            await vi.waitFor(
                () => expect(errorSpy).toHaveBeenCalledWith('ws.io client session close listener failed', error),
            );

            removeListener();
            await vi.waitFor(() => expect(FakeWebSocket.instances).toHaveLength(2));
            await runtime._disconnect();

            expect(failingListener).toHaveBeenCalledTimes(2);
            expect(listener).toHaveBeenCalledTimes(2);
            expect(removedListener).toHaveBeenCalledOnce();
        } finally {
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
        vi.stubGlobal('WebSocket', FakeWebSocket);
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

        const ws = FakeWebSocket.instances[0]!;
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
        vi.stubGlobal('WebSocket', FakeWebSocket);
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
        const ws = FakeWebSocket.instances[0]!;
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
        vi.stubGlobal('WebSocket', FakeWebSocket);
        const runtime = new WsIoClientRuntime({} as never, 'ws://example.test/app', { reconnectDelay: 0 });
        const handshake = async (ws: FakeWebSocket) => {
            ws.emitOpen();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
            await flushMicrotasks();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
            await waitFor(() => runtime._isSessionReady);
        };

        await runtime._connect();
        try {
            const first = FakeWebSocket.instances[0]!;
            await handshake(first);
            first.readyState = 2;
            runtime._emit('event', ['kept']);
            await flushMicrotasks();
            first.close();

            await vi.waitFor(() => expect(FakeWebSocket.instances).toHaveLength(2));
            const second = FakeWebSocket.instances[1]!;
            await handshake(second);
            await waitFor(() => decodeSentPackets(second, wsIoPacketMsgpackCodec).some((packet) => packet.key === 'event'));

            expect(decodeSentPackets(first, wsIoPacketMsgpackCodec).some((packet) => packet.key === 'event')).toBe(false);
            expect(decodeSentPackets(second, wsIoPacketMsgpackCodec).filter((packet) => packet.key === 'event')).toHaveLength(1);
        } finally {
            await runtime._disconnect();
        }
    });

    it.for([
        'open',
        'init',
        'ready',
    ])('should reconnect when %s times out and the peer never closes', async (phase, { expect }) => {
        vi.useFakeTimers();
        vi.stubGlobal('WebSocket', FakeWebSocket);
        const client = new WsIoClient(
            'ws://example.test',
            {
                connectTimeout: 15,
                disconnectTimeout: 20,
                initPacketTimeout: 15,
                readyPacketTimeout: 15,
                reconnectDelay: 5,
            },
        );

        const onClose = vi.fn(() => {});
        client.onSessionClose(onClose);
        await client.connect();
        const ws = FakeWebSocket.instances[0]!;
        ws.autoClose = false;
        try {
            if (phase !== 'open') ws.emitOpen();
            if (phase === 'ready') ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
            await vi.advanceTimersByTimeAsync(15);
            expect(ws.close).toHaveBeenCalledOnce();

            await vi.advanceTimersByTimeAsync(19);
            expect(onClose).not.toHaveBeenCalled();
            await vi.advanceTimersByTimeAsync(1);
            expect(onClose).toHaveBeenCalledOnce();
            await vi.advanceTimersByTimeAsync(5);
            expect(FakeWebSocket.instances).toHaveLength(2);

            ws.emitClose();
            expect(onClose).toHaveBeenCalledOnce();
        } finally {
            ws.emitClose();
            await client.disconnect();
        }
    });

    it('should finish disconnect when called in the same tick as an emit before the session is ready', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeWebSocket);
        const runtime = new WsIoClientRuntime({} as never, 'ws://example.test/app');
        await runtime._connect();

        runtime._emit('event', ['pending']);
        await expect(runtime._disconnect()).resolves.toBeUndefined();
    });

    it('should open a single connection for concurrent connects and accept emits after reconnecting', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeWebSocket);
        const runtime = new WsIoClientRuntime({} as never, 'ws://example.test/app');
        try {
            await Promise.all([
                runtime._connect(),
                runtime._connect(),
            ]);

            expect(FakeWebSocket.instances).toHaveLength(1);

            await Promise.all([
                runtime._disconnect(),
                runtime._disconnect(),
            ]);

            expect(() => runtime._emit('event')).toThrow('Cannot emit while the client is not connected');

            await runtime._connect();
            expect(FakeWebSocket.instances).toHaveLength(2);
            runtime._emit('event');

            const ws = FakeWebSocket.instances[1]!;
            ws.emitOpen();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
            await flushMicrotasks();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
            await waitFor(() => decodeSentPackets(ws, wsIoPacketMsgpackCodec).some((packet) => packet.key === 'event'));
        } finally {
            await runtime._disconnect();
        }
    });

    it('should grow the reconnect delay exponentially up to maxReconnectDelay and reset it after a ready session', async ({ expect }) => {
        vi.useFakeTimers();
        vi.stubGlobal('WebSocket', FakeWebSocket);
        // The first delay is always the base, so the second one checks that jitter is applied
        vi.spyOn(Math, 'random').mockReturnValueOnce(1).mockReturnValueOnce(0.5).mockReturnValue(1);
        const runtime = new WsIoClientRuntime(
            {} as never,
            'ws://example.test/app',
            {
                maxReconnectDelay: 1000,
                reconnectDelay: 100,
            },
        );

        const expectReconnectAfter = async (delayMs: number) => {
            const count = FakeWebSocket.instances.length;
            await vi.advanceTimersByTimeAsync(delayMs - 1);
            expect(FakeWebSocket.instances).toHaveLength(count);
            await vi.advanceTimersByTimeAsync(1);
            expect(FakeWebSocket.instances).toHaveLength(count + 1);
        };

        const handshake = async (ws: FakeWebSocket, ready: boolean) => {
            ws.emitOpen();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
            await flushMicrotasks();
            if (ready) ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
            await flushMicrotasks();
        };

        try {
            await runtime._connect();
            for (const [delayMs, initBeforeClose] of [
                [
                    100,
                    false,
                ],
                [
                    150,
                    false,
                ],
                [
                    400,
                    true,
                ],
                [
                    800,
                    false,
                ],
                [
                    1000,
                    false,
                ],
            ] as const) {
                const ws = FakeWebSocket.instances.at(-1)!;
                if (initBeforeClose) await handshake(ws, false);
                ws.emitClose();
                await expectReconnectAfter(delayMs);
            }

            const ws = FakeWebSocket.instances.at(-1)!;
            await handshake(ws, true);
            ws.emitClose();
            await expectReconnectAfter(100);
        } finally {
            await runtime._disconnect();
        }
    });

    it('should reject emits whose encoded packet exceeds maxOutgoingMessageSize', async ({ expect }) => {
        vi.stubGlobal('WebSocket', FakeWebSocket);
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
