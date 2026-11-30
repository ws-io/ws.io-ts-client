import {
    describe,
    it,
    vi,
} from 'vitest';

import type { ResolvedWsIoClientConfig } from '../src/_internals/config';
import type { WsIoClientRuntime } from '../src/_internals/runtime';
import {
    WsIoPacket,
    WsIoPacketType,
} from '../src/core/packet';
import type { WsIoEncodedPacketData } from '../src/core/packet/codecs';
import { wsIoPacketMsgpackCodec } from '../src/core/packet/codecs/msgpack';
import { WsIoClientSession } from '../src/session';

class FakeWebSocket {
    readonly sent: unknown[] = [];

    readonly close = vi.fn(() => {
        if (this.autoClose) this.emitClose();
    });

    readonly send = vi.fn((data: unknown) => {
        this.sent.push(data);
    });

    autoClose = true;
    readyState = 0;
    onclose: ((event: CloseEvent) => unknown) | null = null;
    onmessage: ((event: MessageEvent) => unknown) | null = null;
    onopen: ((event: Event) => unknown) | null = null;

    emitClose() {
        this.onclose?.({} as CloseEvent);
    }

    emitMessage(data: WsIoEncodedPacketData) {
        this.onmessage?.({ data } as MessageEvent);
    }

    emitOpen() {
        this.readyState = 1;
        this.onopen?.({} as Event);
    }
}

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
        _disconnect: vi.fn(async () => {}),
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

async function flushMicrotasks() {
    await Promise.resolve();
    await Promise.resolve();
}

async function waitFor(predicate: () => boolean) {
    for (let index = 0; index < 50; index++) {
        if (predicate()) return;
        await new Promise<void>((resolve) => void setTimeout(resolve, 0));
    }

    throw new Error('Timed out waiting for condition');
}

// Keep lifecycle tests sequential: mock clearing and the console spy are shared.
describe('wsIoClientSession', () => {
    it.for([
        0,
        '',
        false,
        null,
    ])('should send a falsy synchronous init handler result %o as init response data', async (value, { expect }) => {
        const { session, ws } = createSession({ initHandler: () => value });

        try {
            ws.emitOpen();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
            await flushMicrotasks();

            const initResponse = wsIoPacketMsgpackCodec.decode(ws.sent.at(-1) as WsIoEncodedPacketData);
            expect(initResponse.type).toBe(WsIoPacketType.Init);
            expect(wsIoPacketMsgpackCodec.decodeData(initResponse.data!)).toBe(value);
        } finally {
            await session._cleanup();
        }
    });

    it('should perform init to ready handshake and wakes buffered emit flushing', async ({ expect }) => {
        const initHandler = vi.fn(() => ['client-init']);
        const onSessionReadyHandler = vi.fn(() => {});
        const {
            runtime,
            session,
            ws,
        } = createSession({
            initHandler,
            onSessionReadyHandler,
        });

        ws.emitOpen();
        ws.emitMessage(
            wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit(wsIoPacketMsgpackCodec.encodeData(['server-init']))),
        );

        await flushMicrotasks();

        expect(initHandler).toHaveBeenCalledWith(session, ['server-init']);
        const initResponse = wsIoPacketMsgpackCodec.decode(ws.sent.at(-1) as WsIoEncodedPacketData);
        expect(initResponse.type).toBe(WsIoPacketType.Init);
        expect(wsIoPacketMsgpackCodec.decodeData(initResponse.data!)).toStrictEqual(['client-init']);

        ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
        await flushMicrotasks();

        expect(session.isReady).toBe(true);
        expect(runtime._wakeSendEventDataPromise).toHaveBeenCalledOnce();
        expect(onSessionReadyHandler).toHaveBeenCalledWith(session);
        expect(runtime._invokeSessionReadyHandlers).toHaveBeenCalledOnce();

        session._close();
        await session._waitForClose;
        await session._cleanup();
        expect(runtime._invokeSessionCloseHandlers).toHaveBeenCalledOnce();
    });

    it('should close the transport when packet handling fails', async ({ expect }) => {
        const { session, ws } = createSession();

        ws.emitOpen();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
        await session._waitForClose;

        expect(ws.close).toHaveBeenCalledOnce();
        await session._cleanup();
    });

    it('should close the transport when receiving an event with an empty key', async ({ expect }) => {
        const { session, ws } = createSession();

        ws.emitOpen();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
        await flushMicrotasks();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
        await flushMicrotasks();

        ws.close.mockClear();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode({
            data: undefined,
            key: '',
            type: WsIoPacketType.Event,
        }));

        await session._waitForClose;

        expect(ws.close).toHaveBeenCalledOnce();
        await session._cleanup();
    });

    it('should isolate user event handler failures from the transport lifecycle', async ({ expect }) => {
        const handler = vi.fn(() => {
            throw new Error('handler failed');
        });

        const {
            runtime,
            session,
            ws,
        } = createSession();

        runtime._eventHandlers.set(
            'event',
            new Map([
                [
                    0,
                    handler,
                ],
            ]),
        );

        ws.emitOpen();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
        await flushMicrotasks();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
        await flushMicrotasks();

        ws.close.mockClear();
        ws.emitMessage(
            wsIoPacketMsgpackCodec.encode(WsIoPacket.newEvent('event', wsIoPacketMsgpackCodec.encodeData(['payload']))),
        );

        await waitFor(() => handler.mock.calls.length === 1);

        expect(handler).toHaveBeenCalledWith('payload');
        expect(ws.close).not.toHaveBeenCalled();

        session._close();
        await session._waitForClose;
        await session._cleanup();
    });

    it('should dispatch incoming events in wire order and waits for each event', async ({ expect }) => {
        const calls: string[] = [];
        let releaseFirst!: () => void;
        const firstHandlerStarted = new Promise<void>((resolve) => {
            releaseFirst = resolve;
        });

        const {
            runtime,
            session,
            ws,
        } = createSession();

        runtime._eventHandlers.set(
            'event',
            new Map([
                [
                    0,
                    async (payload: string) => {
                        calls.push(`start:${payload}`);
                        if (payload === 'first') await firstHandlerStarted;
                        calls.push(`end:${payload}`);
                    },
                ],
            ]),
        );

        ws.emitOpen();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
        await flushMicrotasks();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
        await flushMicrotasks();

        ws.emitMessage(
            wsIoPacketMsgpackCodec.encode(WsIoPacket.newEvent('event', wsIoPacketMsgpackCodec.encodeData(['first']))),
        );

        ws.emitMessage(
            wsIoPacketMsgpackCodec.encode(WsIoPacket.newEvent('event', wsIoPacketMsgpackCodec.encodeData(['second']))),
        );

        await waitFor(() => calls.length === 1);
        expect(calls).toStrictEqual(['start:first']);

        releaseFirst();
        await waitFor(() => calls.length === 4);
        expect(calls).toStrictEqual([
            'start:first',
            'end:first',
            'start:second',
            'end:second',
        ]);

        session._close();
        await session._waitForClose;
        await session._cleanup();
    });

    it('should stop event dispatch during cleanup without waiting for a hanging handler', async ({ expect }) => {
        let hasStarted = false;

        const {
            runtime,
            session,
            ws,
        } = createSession();

        runtime._eventHandlers.set(
            'event',
            new Map([
                [
                    0,
                    async () => {
                        hasStarted = true;
                        await new Promise<void>(() => {});
                    },
                ],
            ]),
        );

        ws.emitOpen();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
        await flushMicrotasks();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
        await flushMicrotasks();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newEvent('event')));

        await waitFor(() => hasStarted);
        await expect(session._cleanup()).resolves.toBeUndefined();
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
        runtime._eventHandlers.set(
            'event',
            new Map([
                [
                    0,
                    handler,
                ],
            ]),
        );

        ws.emitOpen();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
        await flushMicrotasks();
        ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
        await flushMicrotasks();
        ws.autoClose = false;
        ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newEvent('event')));
        ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newEvent('event')));

        if (kind === 'local') session._close();
        else if (kind === 'remote') ws.emitClose();
        else ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Disconnect }));

        expect(session.isReady).toBe(false);
        await session._cleanup();
        expect(handler).not.toHaveBeenCalled();
        expect(runtime._disconnect).toHaveBeenCalledTimes(kind === 'disconnect' ? 1 : 0);
    });

    it('should report ready handler failures without closing the session', async ({ expect }) => {
        const error = new Error('ready hook failed');
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { session, ws } = createSession({
            onSessionReadyHandler: async () => {
                throw error;
            },
        });

        try {
            ws.emitOpen();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode(WsIoPacket.newInit()));
            await flushMicrotasks();
            ws.emitMessage(wsIoPacketMsgpackCodec.encode({ type: WsIoPacketType.Ready }));
            await flushMicrotasks();
            await waitFor(() => errorSpy.mock.calls.length > 0);
            expect(errorSpy).toHaveBeenCalledWith('ws.io client session ready handler failed', error);
            expect(session.isReady).toBe(true);
        } finally {
            errorSpy.mockRestore();
            session._close();
            await session._cleanup();
        }
    });

    it('should invoke session close listeners even when the close handler fails', async ({ expect }) => {
        const onSessionCloseHandler = async () => {
            throw new Error('close hook failed');
        };

        const { runtime, session } = createSession({ onSessionCloseHandler });

        session._close();
        await session._cleanup();
        expect(runtime._invokeSessionCloseHandlers).toHaveBeenCalledOnce();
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
    });
});
