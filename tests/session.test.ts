import { runInNewContext } from 'node:vm';

import {
    afterEach,
    describe,
    it,
    vi,
} from 'vitest';

import type { ResolvedWsIoClientConfig } from '../src/_internals/config';
import { packetDataToUint8Array } from '../src/_internals/packet-data';
import type {
    EventHandler,
    WsIoClientRuntime,
} from '../src/_internals/runtime';
import {
    WsIoPacket,
    WsIoPacketType,
} from '../src/core/packet';
import { wsIoPacketMsgpackCodec } from '../src/core/packet/codecs/msgpack';
import { WsIoClientSession } from '../src/session';

import {
    beginHandshake,
    completeHandshake,
    decodeSentPackets,
    FakeWebSocket,
    waitForAssertion,
} from './_helpers/websocket';

function createRuntime(config: Partial<ResolvedWsIoClientConfig> = {}) {
    return {
        _client: {},
        _config: {
            connectTimeout: 10_000,
            disconnectTimeout: 5_000,
            initHandlerTimeout: 1_000,
            initPacketTimeout: 10_000,
            onSessionCloseHandlerTimeout: 1_000,
            packetCodec: wsIoPacketMsgpackCodec,
            pingInterval: 10_000,
            readyPacketTimeout: 10_000,
            reconnectDelay: 1_000,
            requestPath: '/ws.io',
            ...config,
        },
        _disconnectCurrentRun: vi.fn(async () => {}),
        _eventHandlers: new Map(),
        _invokeSessionCloseHandlers: vi.fn(() => {}),
        _invokeSessionReadyHandlers: vi.fn(() => {}),
        _wakeSendEventDataPromise: vi.fn(() => {}),
    } as unknown as WsIoClientRuntime;
}

function createSession(config: Partial<ResolvedWsIoClientConfig> = {}) {
    const runtime = createRuntime(config);
    const ws = new FakeWebSocket();
    const session = new WsIoClientSession(runtime, ws as unknown as WebSocket);
    return {
        runtime,
        session,
        ws,
    };
}

async function emitPacket(ws: FakeWebSocket, packet: WsIoPacket) {
    await ws.emitMessage(wsIoPacketMsgpackCodec.encode(packet));
}

function registerEventHandler(runtime: WsIoClientRuntime, key: string, handler: EventHandler) {
    runtime._eventHandlers.set(
        key,
        new Map([
            [
                0,
                handler,
            ],
        ]),
    );
}

describe('wsIoClientSession', () => {
    afterEach(() => {
        FakeWebSocket.reset();
        vi.useRealTimers();
    });

    it.for([
        undefined,
        0,
        '',
        false,
        null,
    ])('should preserve the init handler result %o in the response', async (value, { expect }) => {
        const { session, ws } = createSession({ initHandler: () => value });

        try {
            await beginHandshake(ws);

            const [initResponse] = decodeSentPackets(ws, wsIoPacketMsgpackCodec);
            expect(initResponse!.type).toBe(WsIoPacketType.Init);
            const data = initResponse!.data;
            expect(data && wsIoPacketMsgpackCodec.decodeData(data)).toBe(value);
        } finally {
            await session._cleanup();
        }
    });

    it('should answer an Init with an undecodable payload when no init handler reads it', async ({ expect }) => {
        const { session, ws } = createSession();

        try {
            ws.emitOpen();
            // A two-element array header without elements fails to decode.
            await emitPacket(ws, WsIoPacket.newInit(Uint8Array.of(0x92)));

            expect(ws.close).not.toHaveBeenCalled();
            expect(decodeSentPackets(ws, wsIoPacketMsgpackCodec)).toStrictEqual([
                {
                    data: undefined,
                    key: undefined,
                    type: WsIoPacketType.Init,
                },
            ]);
        } finally {
            await session._cleanup();
        }
    });

    it('should complete the init handshake and wake the send loop when ready', async ({ expect }) => {
        const initHandler = vi.fn(() => ['client-init']);
        const {
            runtime,
            session,
            ws,
        } = createSession({ initHandler });

        ws.emitOpen();
        await emitPacket(ws, WsIoPacket.newInit(wsIoPacketMsgpackCodec.encodeData(['server-init'])));

        expect(initHandler).toHaveBeenCalledWith(session, ['server-init']);
        const [initResponse] = decodeSentPackets(ws, wsIoPacketMsgpackCodec);
        expect(initResponse!.type).toBe(WsIoPacketType.Init);
        expect(wsIoPacketMsgpackCodec.decodeData(initResponse!.data!)).toStrictEqual(['client-init']);

        await emitPacket(ws, { type: WsIoPacketType.Ready });

        expect(session.isReady).toBe(true);
        expect(runtime._wakeSendEventDataPromise).toHaveBeenCalledOnce();
        expect(runtime._invokeSessionReadyHandlers).toHaveBeenCalledExactlyOnceWith(session);

        session._close();
        await session._waitForClose;
        await session._cleanup();
        expect(runtime._invokeSessionCloseHandlers).toHaveBeenCalledOnce();
    });

    it.for([
        'already resolved',
        'pending',
    ])('should skip the init response on close with an init result that is %s', async (state, { expect }) => {
        vi.useFakeTimers();
        const init = Promise.withResolvers<string>();
        const initHandler = vi.fn<NonNullable<ResolvedWsIoClientConfig['initHandler']>>().mockReturnValue(init.promise);
        const { session, ws } = createSession({ initHandler });

        try {
            if (state === 'already resolved') init.resolve('client-init');
            ws.emitOpen();
            const handling = emitPacket(ws, WsIoPacket.newInit());
            expect(initHandler).toHaveBeenCalledOnce();

            ws.emitClose();
            await handling;
            init.resolve('client-init');
            await init.promise;
            expect(ws.send).not.toHaveBeenCalled();
        } finally {
            await session._cleanup();
        }
    });

    it.for([
        'ArrayBuffer',
        'offset view',
    ])('should send the selected bytes of a cross-realm %s returned by the codec', async (kind, { expect }) => {
        const ForeignBytes = runInNewContext('Uint8Array') as Uint8ArrayConstructor;
        const encoded = kind === 'ArrayBuffer'
            ? ForeignBytes.of(1, 2, 3).buffer
            : ForeignBytes.of(0, 1, 2, 3, 0).subarray(1, 4);

        const { session, ws } = createSession({
            packetCodec: {
                ...wsIoPacketMsgpackCodec,
                encode: () => encoded,
            },
        });

        try {
            await beginHandshake(ws);

            expect(ws.send).toHaveBeenCalledOnce();
            expect(packetDataToUint8Array(ws.sent[0])).toStrictEqual(Uint8Array.of(1, 2, 3));
        } finally {
            await session._cleanup();
        }
    });

    it('should close the transport when Ready arrives before Init', async ({ expect }) => {
        const { session, ws } = createSession();

        try {
            ws.emitOpen();
            await emitPacket(ws, { type: WsIoPacketType.Ready });

            expect(ws.close).toHaveBeenCalledOnce();
        } finally {
            await session._cleanup();
        }
    });

    it.for([
        'built-in',
        'permissive custom',
    ])('should close the transport on an empty event key with the %s codec', async (kind, { expect }) => {
        const decode = vi.fn(wsIoPacketMsgpackCodec.decode);
        const { session, ws } = createSession({
            packetCodec: {
                ...wsIoPacketMsgpackCodec,
                decode,
            },
        });

        const emptyKeyPacket = {
            key: '',
            type: WsIoPacketType.Event,
        };

        try {
            await completeHandshake(ws);
            expect(session.isReady).toBe(true);
            if (kind === 'permissive custom') decode.mockReturnValueOnce(emptyKeyPacket);
            await emitPacket(ws, emptyKeyPacket);

            expect(ws.close).toHaveBeenCalledOnce();
        } finally {
            await session._cleanup();
        }
    });

    it('should ignore early events and distinguish a nil payload from one null argument after Ready', async ({ expect }) => {
        const {
            runtime,
            session,
            ws,
        } = createSession();

        const listener = vi.fn(() => {});
        registerEventHandler(runtime, 'update', listener);
        const update = async (value: unknown) => {
            await emitPacket(ws, WsIoPacket.newEvent('update', wsIoPacketMsgpackCodec.encodeData(value)));
        };

        try {
            await beginHandshake(ws);
            await update(['early']);
            await emitPacket(ws, { type: WsIoPacketType.Ready });
            await update(null);
            await update([null]);

            await waitForAssertion(
                () => expect(listener.mock.calls).toStrictEqual([
                    [],
                    [null],
                ]),
            );
        } finally {
            await session._cleanup();
        }
    });

    it.for([
        'throws',
        'rejects',
    ])('should dispatch later events when a handler %s', async (outcome, { expect }) => {
        const receivedLater = Promise.withResolvers<void>();
        const error = new Error('handler failed');
        const handler = vi.fn(
            outcome === 'throws'
                ? () => {
                    throw error;
                }
                : async () => {
                    throw error;
                },
        );

        const {
            runtime,
            session,
            ws,
        } = createSession();

        registerEventHandler(runtime, 'event', handler);
        registerEventHandler(runtime, 'later', receivedLater.resolve);
        const debugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});

        try {
            await completeHandshake(ws);
            await emitPacket(ws, WsIoPacket.newEvent('event', wsIoPacketMsgpackCodec.encodeData(['payload'])));
            await emitPacket(ws, WsIoPacket.newEvent('later'));
            await receivedLater.promise;

            expect(handler).toHaveBeenCalledExactlyOnceWith('payload');
            expect(debugSpy).toHaveBeenCalledExactlyOnceWith('ws.io client event handler failed', 'event', error);
            expect(ws.close).not.toHaveBeenCalled();
        } finally {
            debugSpy.mockRestore();
            await session._cleanup();
        }
    });

    it('should close the transport when event arguments are not a list', async ({ expect }) => {
        const handler = vi.fn(() => {});
        const {
            runtime,
            session,
            ws,
        } = createSession();

        registerEventHandler(runtime, 'event', handler);

        try {
            await completeHandshake(ws);
            expect(session.isReady).toBe(true);
            await emitPacket(ws, WsIoPacket.newEvent('event', wsIoPacketMsgpackCodec.encodeData('payload')));
            await session._waitForClose;

            expect(ws.close).toHaveBeenCalledOnce();
            expect(handler).not.toHaveBeenCalled();
        } finally {
            await session._cleanup();
        }
    });

    it('should dispatch incoming events in wire order and wait for each event', async ({ expect }) => {
        const calls: string[] = [];
        const firstStarted = Promise.withResolvers<void>();
        const releaseFirst = Promise.withResolvers<void>();
        const secondFinished = Promise.withResolvers<void>();

        const {
            runtime,
            session,
            ws,
        } = createSession();

        registerEventHandler(
            runtime,
            'event',
            async (payload: string) => {
                calls.push(`start:${payload}`);
                if (payload === 'first') {
                    firstStarted.resolve();
                    await releaseFirst.promise;
                }

                calls.push(`end:${payload}`);
                if (payload === 'second') secondFinished.resolve();
            },
        );

        try {
            await completeHandshake(ws);
            await emitPacket(ws, WsIoPacket.newEvent('event', wsIoPacketMsgpackCodec.encodeData(['first'])));
            await firstStarted.promise;
            await emitPacket(ws, WsIoPacket.newEvent('event', wsIoPacketMsgpackCodec.encodeData(['second'])));
            expect(calls).toStrictEqual(['start:first']);

            releaseFirst.resolve();
            await secondFinished.promise;
            expect(calls).toStrictEqual([
                'start:first',
                'end:first',
                'start:second',
                'end:second',
            ]);
        } finally {
            releaseFirst.resolve();
            await session._cleanup();
        }
    });

    it('should stop event dispatch during cleanup without waiting for a hanging handler', async ({ expect }) => {
        const started = Promise.withResolvers<void>();
        const release = Promise.withResolvers<void>();
        const handler = vi.fn(async () => {
            started.resolve();
            await release.promise;
        });

        const {
            runtime,
            session,
            ws,
        } = createSession();

        registerEventHandler(runtime, 'event', handler);

        await completeHandshake(ws);
        await emitPacket(ws, WsIoPacket.newEvent('event'));
        await started.promise;
        await emitPacket(ws, WsIoPacket.newEvent('event'));
        await session._cleanup();

        release.resolve();
        expect(handler).toHaveBeenCalledOnce();
    });

    it.for([
        'local',
        'remote',
        'disconnect',
    ] as const)('should stop queued event dispatch immediately on %s close', async (kind, { expect }) => {
        const {
            runtime,
            session,
            ws,
        } = createSession();

        const handler = vi.fn(() => {});
        registerEventHandler(runtime, 'event', handler);

        await completeHandshake(ws);
        expect(session.isReady).toBe(true);
        ws.autoClose = false;
        void emitPacket(ws, WsIoPacket.newEvent('event'));
        void emitPacket(ws, WsIoPacket.newEvent('event'));

        if (kind === 'local') session._close();
        else if (kind === 'remote') ws.emitClose();
        else await emitPacket(ws, { type: WsIoPacketType.Disconnect });

        expect(session.isReady).toBe(false);
        await session._cleanup();
        expect(handler).not.toHaveBeenCalled();
        expect(runtime._disconnectCurrentRun).toHaveBeenCalledTimes(kind === 'disconnect' ? 1 : 0);
    });

    it('should invoke session close listeners even when the close handler fails', async ({ expect }) => {
        const onSessionCloseHandler = async () => {
            throw new Error('close hook failed');
        };

        const {
            runtime,
            session,
            ws,
        } = createSession({ onSessionCloseHandler });

        ws.emitOpen();
        session._close();
        await session._cleanup();
        expect(runtime._invokeSessionCloseHandlers).toHaveBeenCalledOnce();
    });

    it('should not run close hooks when the websocket never opened', async ({ expect }) => {
        const onSessionCloseHandler = vi.fn(() => {});
        const { runtime, session } = createSession({ onSessionCloseHandler });

        session._close();
        await session._cleanup();
        expect(onSessionCloseHandler).not.toHaveBeenCalled();
        expect(runtime._invokeSessionCloseHandlers).not.toHaveBeenCalled();
    });

    it('should run the close handler once for an opened session', async ({ expect }) => {
        const onSessionCloseHandler = vi.fn(() => {});
        const {
            runtime,
            session,
            ws,
        } = createSession({ onSessionCloseHandler });

        ws.emitOpen();
        session._close();
        await session._cleanup();
        expect(onSessionCloseHandler).toHaveBeenCalledExactlyOnceWith(session);
        expect(runtime._invokeSessionCloseHandlers).toHaveBeenCalledOnce();
    });

    it('should stop the heartbeat and close the transport when a heartbeat send fails', async ({ expect }) => {
        vi.useFakeTimers();
        const { session, ws } = createSession({ pingInterval: 5 });

        try {
            ws.emitOpen();
            await vi.advanceTimersByTimeAsync(5);
            expect(ws.send).toHaveBeenCalledExactlyOnceWith(Uint8Array.of(0x01));

            ws.send.mockImplementationOnce(() => {
                throw new Error('heartbeat send failed');
            });

            await vi.advanceTimersByTimeAsync(10);
            expect(ws.close).toHaveBeenCalledOnce();
            expect(ws.send).toHaveBeenCalledTimes(2);
        } finally {
            await session._cleanup();
        }
    });

    it('should not revive a closing session on a late websocket open', ({ expect }) => {
        const { session, ws } = createSession();
        ws.autoClose = false;

        session._close();
        ws.close.mockClear();
        ws.emitOpen();

        expect(session._isCreated).toBe(false);
        expect(session.isReady).toBe(false);
        expect(ws.close).toHaveBeenCalledOnce();
        ws.emitClose();
    });
});
