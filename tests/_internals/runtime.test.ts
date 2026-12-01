import {
    afterEach,
    beforeEach,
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
    beginHandshake,
    completeHandshake,
    decodeSentPackets,
    FakeWebSocket,
    waitFor,
} from '../_helpers/websocket';

describe('wsIoClientRuntime', () => {
    beforeEach(() => {
        vi.stubGlobal('WebSocket', FakeWebSocket);
    });

    afterEach(() => {
        FakeWebSocket.reset();
        vi.useRealTimers();
    });

    it('should connect to configured requestPath while preserving namespace in query', async ({ expect }) => {
        const runtime = new WsIoClientRuntime(
            {} as never,
            'ws://example.test/app//namespace//?token=a%26b&namespace=ignored',
            { requestPath: '/custom//ws/' },
        );

        await runtime._connect();
        try {
            const ws = FakeWebSocket.instances[0]!;
            expect(ws.url!.toString()).toBe('ws://example.test/custom/ws?token=a%26b&namespace=%2Fapp%2Fnamespace');
            expect(ws.binaryType).toBe('arraybuffer');
        } finally {
            await runtime._disconnect();
        }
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
        [
            'app?token=a%23b',
            'wss://base.test:9443/ws.io?token=a%23b&namespace=%2Fassets%2Fapp',
            'https://base.test:9443/assets/',
        ],
    ] as const)('should resolve %s to %s', async (
        [
            input,
            expected,
            documentBase,
        ],
        { expect },
    ) => {
        vi.stubGlobal('location', new URL('https://page.test:8443/dir/page?query=1'));
        vi.stubGlobal('document', documentBase ? { baseURI: documentBase } : undefined);
        const runtime = new WsIoClientRuntime({} as never, input);

        await runtime._connect();
        try {
            expect(FakeWebSocket.instances[0]!.url!.toString()).toBe(expected);
        } finally {
            await runtime._disconnect();
        }
    });

    it('should leave a caller-provided URL object unchanged', async ({ expect }) => {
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
        const runtime = new WsIoClientRuntime({} as never, 'ws://example.test/app');

        await runtime._connect();
        try {
            runtime._emit('queued-event', ['payload']);

            const ws = FakeWebSocket.instances[0]!;
            await completeHandshake(ws);
            const sentEvent = () => decodeSentPackets(ws, wsIoPacketMsgpackCodec)
                .find((packet) => packet.key === 'queued-event');

            await waitFor(() => sentEvent() !== undefined);
            const eventPacket = sentEvent()!;
            expect(eventPacket.type).toBe(WsIoPacketType.Event);
            expect(wsIoPacketMsgpackCodec.decodeData(eventPacket.data!)).toStrictEqual(['payload']);
        } finally {
            await runtime._disconnect();
        }
    });

    it('should distinguish omitted event data from an explicit MessagePack nil argument', async ({ expect }) => {
        const client = new WsIoClient('ws://example.test/app');
        await client.connect();
        try {
            const ws = FakeWebSocket.instances[0]!;
            await completeHandshake(ws);

            client.emit('update');
            client.emit('update', undefined);
            client.emit('update', null);
            client.emit('update', {});
            client.emit('update', { name: undefined });

            const events = () => decodeSentPackets(ws, wsIoPacketMsgpackCodec).filter((packet) => packet.key === 'update');
            await waitFor(() => events().length === 5);
            const [
                omitted,
                explicitUndefined,
                explicitNull,
                missingProperty,
                explicitUndefinedProperty,
            ] = events();

            const nilArgument = Uint8Array.of(0x91, 0xC0);
            expect(omitted!.data).toBeUndefined();
            expect(explicitUndefined!.data).toStrictEqual(nilArgument);
            expect(explicitNull!.data).toStrictEqual(nilArgument);
            expect(wsIoPacketMsgpackCodec.decodeData(missingProperty!.data!)).toStrictEqual([{}]);
            expect(wsIoPacketMsgpackCodec.decodeData(explicitUndefinedProperty!.data!)).toStrictEqual([{ name: null }]);
        } finally {
            await client.disconnect();
        }
    });

    it('should run session ready listeners on every ready and immediately only when requested', async ({ expect }) => {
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
            await completeHandshake(FakeWebSocket.instances[0]!);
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
            await completeHandshake(FakeWebSocket.instances[1]!);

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

        try {
            await client.connect();
            const first = FakeWebSocket.instances[0]!;
            await completeHandshake(first);
            expect(calls).toEqual([
                'hook',
                'immediate',
                'existing',
            ]);

            calls.length = 0;
            first.emitClose();
            await waitFor(() => FakeWebSocket.instances.length === 2);
            await completeHandshake(FakeWebSocket.instances[1]!);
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
        const readyInfos = () => listener.mock.calls.map(([, info]) => info);
        try {
            await client.connect();
            await completeHandshake(FakeWebSocket.instances[0]!);
            FakeWebSocket.instances[0]!.close();
            await vi.waitFor(() => expect(FakeWebSocket.instances).toHaveLength(2));
            await completeHandshake(FakeWebSocket.instances[1]!);

            const immediateListener = vi.fn((_client: unknown, _info: unknown) => {});
            client.onSessionReady(immediateListener, { immediate: true });
            expect(immediateListener).toHaveBeenCalledExactlyOnceWith(client, { isReconnect: true });

            await client.disconnect();
            await client.connect();
            await completeHandshake(FakeWebSocket.instances[2]!);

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
        const eventHandler = vi.fn(() => {});
        const initHandler = vi.fn(() => ['client-init']);
        const runtime = new WsIoClientRuntime(
            {} as never,
            'ws://example.test/app',
            {
                initHandler,
                packetCodec: codec,
            },
        );

        runtime._on('serverEvent', eventHandler);
        await runtime._connect();
        try {
            const ws = FakeWebSocket.instances[0]!;
            ws.emitOpen();
            await ws.emitMessage(codec.encode(WsIoPacket.newInit(codec.encodeData(['server-init']))));

            expect(initHandler).toHaveBeenCalledOnce();
            expect(initHandler.mock.lastCall).toEqual([
                expect.anything(),
                ['server-init'],
            ]);

            const initResponse = decodeSentPackets(ws, codec).find((packet) => packet.type === WsIoPacketType.Init);
            expect(codec.decodeData(initResponse!.data!)).toStrictEqual(['client-init']);

            await ws.emitMessage(codec.encode({ type: WsIoPacketType.Ready }));
            await ws.emitMessage(codec.encode(WsIoPacket.newEvent('serverEvent', codec.encodeData(['server-payload']))));
            await waitFor(() => eventHandler.mock.calls.length === 1);
            expect(eventHandler).toHaveBeenCalledWith('server-payload');

            runtime._emit('clientEvent', ['client-payload']);
            const sentEvent = () => decodeSentPackets(ws, codec).find((packet) => packet.key === 'clientEvent');
            await waitFor(() => sentEvent() !== undefined);

            expect(codec.decodeData(sentEvent()!.data!)).toStrictEqual(['client-payload']);
        } finally {
            await runtime._disconnect();
        }
    });

    it.for([
        [
            'Object.prototype names',
            [
                '__proto__',
                'constructor',
                'toString',
            ],
        ],
        [
            'distinct Unicode names',
            [
                '\u00E9',
                'e\u0301',
                '👩🏽‍💻',
                '\u200B',
            ],
        ],
    ] as const)('should route events by their exact keys for %s', async ([_name, keys], { expect }) => {
        const runtime = new WsIoClientRuntime({} as never, 'ws://example.test/app');
        const handlers = new Map(keys.map((event) => [
            event,
            vi.fn((_value: unknown) => {}),
        ]));

        for (const [event, handler] of handlers) runtime._on(event, handler);
        await runtime._connect();
        try {
            const ws = FakeWebSocket.instances[0]!;
            await completeHandshake(ws);
            for (const event of keys) {
                await ws.emitMessage(wsIoPacketMsgpackCodec.encode(
                    WsIoPacket.newEvent(event, wsIoPacketMsgpackCodec.encodeData([event])),
                ));
            }

            await waitFor(() => [...handlers.values()].every((handler) => handler.mock.calls.length === 1));
            for (const [event, handler] of handlers) expect(handler).toHaveBeenCalledExactlyOnceWith(event);
            expect(runtime._isSessionReady).toBe(true);
        } finally {
            await runtime._disconnect();
        }
    });

    it('should keep other registrations of a callback after its off function is called', async ({ expect }) => {
        const client = new WsIoClient('ws://example.test/app');
        const listener = vi.fn((_key: unknown) => {});
        const offFirst = client.on('event', listener);
        client.on('event', listener);

        offFirst();
        offFirst();

        const offLast = client.on('removed', listener);
        offLast();

        const removedByEvent = vi.fn(() => {});
        const offStale = client.on('stale', listener);
        client.on('stale', removedByEvent);
        client.off('stale');
        client.on('stale', listener);
        offStale();

        await client.connect();
        try {
            const ws = FakeWebSocket.instances[0]!;
            await completeHandshake(ws);
            const ignored = WsIoPacket.newEvent('removed', wsIoPacketMsgpackCodec.encodeData('not an argument list'));
            await ws.emitMessage(wsIoPacketMsgpackCodec.encode(ignored));
            for (const event of [
                'event',
                'stale',
            ]) {
                await ws.emitMessage(wsIoPacketMsgpackCodec.encode(
                    WsIoPacket.newEvent(event, wsIoPacketMsgpackCodec.encodeData([event])),
                ));
            }

            await waitFor(() => listener.mock.calls.length === 2);
            expect(listener.mock.calls).toStrictEqual([
                ['event'],
                ['stale'],
            ]);

            expect(removedByEvent).not.toHaveBeenCalled();
        } finally {
            await client.disconnect();
        }
    });

    it('should keep an emit made while the socket is closing for the next session', async ({ expect }) => {
        vi.useFakeTimers();
        const runtime = new WsIoClientRuntime({} as never, 'ws://example.test/app', { reconnectDelay: 0 });
        await runtime._connect();
        try {
            const first = FakeWebSocket.instances[0]!;
            await completeHandshake(first);
            let readyState = 2;
            const readReadyState = vi.fn(() => readyState);
            Object.defineProperty(
                first,
                'readyState',
                {
                    get: readReadyState,
                    set(value: number) {
                        readyState = value;
                    },
                },
            );

            runtime._emit('event', ['kept']);
            await vi.waitFor(() => expect(readReadyState).toHaveBeenCalled());
            first.close();

            await vi.waitFor(() => expect(FakeWebSocket.instances).toHaveLength(2));
            const second = FakeWebSocket.instances[1]!;
            await completeHandshake(second);
            await vi.waitFor(() => expect(decodeSentPackets(second, wsIoPacketMsgpackCodec)
                .filter((packet) => packet.key === 'event')).toHaveLength(1));

            expect(decodeSentPackets(first, wsIoPacketMsgpackCodec).some((packet) => packet.key === 'event')).toBe(false);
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
            if (phase === 'ready') await beginHandshake(ws);
            else if (phase === 'init') ws.emitOpen();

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
        const runtime = new WsIoClientRuntime({} as never, 'ws://example.test/app');
        await runtime._connect();

        runtime._emit('event', ['pending']);
        await expect(runtime._disconnect()).resolves.toBeUndefined();
    });

    it('should open a single connection for concurrent connects and accept emits after reconnecting', async ({ expect }) => {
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
            await completeHandshake(ws);
            await waitFor(() => decodeSentPackets(ws, wsIoPacketMsgpackCodec).some((packet) => packet.key === 'event'));
        } finally {
            await runtime._disconnect();
        }
    });

    it('should grow the reconnect delay exponentially up to maxReconnectDelay and reset it after a ready session', async ({ expect }) => {
        vi.useFakeTimers();
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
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
                    250,
                    true,
                ],
                [
                    450,
                    false,
                ],
                [
                    550,
                    false,
                ],
            ] as const) {
                const ws = FakeWebSocket.instances.at(-1)!;
                if (initBeforeClose) await beginHandshake(ws);
                ws.emitClose();
                await expectReconnectAfter(delayMs);
            }

            const ws = FakeWebSocket.instances.at(-1)!;
            await completeHandshake(ws);
            ws.emitClose();
            await expectReconnectAfter(100);
        } finally {
            await runtime._disconnect();
        }
    });

    it('should enforce maxOutgoingMessageSize on the encoded packet byte length', async ({ expect }) => {
        const codec = wsIoPacketMsgpackCodec;
        const payload = '👩🏽‍💻'.repeat(8);
        const encoded = codec.encode(WsIoPacket.newEvent('event', codec.encodeData([payload])));
        const client = new WsIoClient('ws://example.test/app', { maxOutgoingMessageSize: encoded.byteLength });
        await client.connect();
        try {
            expect(() => client.emit('event', `${payload}x`)).toThrow(RangeError);
            client.emit('event', payload);

            const ws = FakeWebSocket.instances[0]!;
            await completeHandshake(ws);
            const sentEvents = () => decodeSentPackets(ws, codec).filter((packet) => packet.key === 'event');
            await waitFor(() => sentEvents().length === 1);

            expect(codec.decodeData(sentEvents()[0]!.data!)).toStrictEqual([payload]);
        } finally {
            await client.disconnect();
        }
    });
});
