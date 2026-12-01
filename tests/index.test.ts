import {
    describe,
    it,
} from 'vitest';

import { WsIoClient } from '../src';

describe.concurrent('wsIoClient public guards', () => {
    it('should reject URL schemes other than http(s) and ws(s) before any connection attempt', ({ expect }) => {
        expect(() => new WsIoClient('ftp://example.test')).toThrow('Invalid URL scheme: ftp');
    });

    it.for([
        'https://example.test/app#panel',
        new URL('ws://example.test/app#'),
    ])('should reject a WebSocket URL with a fragment at construction: %s', (url, { expect }) => {
        expect(() => new WsIoClient(url)).toThrow('WebSocket URL cannot contain a fragment');
    });

    it.skipIf(globalThis.document?.baseURI !== undefined || globalThis.location?.href !== undefined)(
        'should reject relative URLs when there is no page location to resolve against',
        ({ expect }) => {
            expect(() => new WsIoClient('/app')).toThrow(TypeError);
        },
    );

    it.for([
        [
            '/世界',
            '/%E4%B8%96%E7%95%8C',
        ],
        [
            '/a+b',
            '/a+b',
        ],
    ])('should reject invalid namespace path %j', ([path, encodedPath], { expect }) => {
        expect(() => new WsIoClient(`ws://example.test${path}`)).toThrow(`Invalid path: ${encodedPath}`);
    });

    it('should accept a namespace containing allowed punctuation', ({ expect }) => {
        expect(() => new WsIoClient('ws://example.test/a-b_c.d/E9')).not.toThrow();
    });

    it.for([
        '/世界',
        '/😀',
        '/a%20b',
        '/a/./b',
        '/a/../b',
        '/a\\b',
        '/a\tb',
        '/a\nb',
    ])('should reject invalid request path %j before URL rewriting', (requestPath, { expect }) => {
        expect(() => new WsIoClient('ws://example.test/test', { requestPath })).toThrow('Invalid path:');
    });

    it.for([
        -1,
        Number.NaN,
        Infinity,
        -Infinity,
        2 ** 31,
    ])('should reject an out-of-range timeout %s', (connectTimeout, { expect }) => {
        expect(() => new WsIoClient('ws://example.test', { connectTimeout })).toThrow(RangeError);
    });

    it('should validate maxReconnectDelay when provided', ({ expect }) => {
        expect(() => new WsIoClient('ws://example.test', { maxReconnectDelay: 2 ** 31 })).toThrow(RangeError);
    });

    it('should reject a non-numeric duration', ({ expect }) => {
        expect(() => new WsIoClient('ws://example.test', { reconnectDelay: '1' as never })).toThrow(TypeError);
    });

    it('should reject a zero heartbeat interval', ({ expect }) => {
        expect(() => new WsIoClient('ws://example.test', { pingInterval: 0 })).toThrow(RangeError);
    });

    it.for([
        0,
        1.5,
        Infinity,
        Number.MAX_SAFE_INTEGER + 1,
    ])('should reject invalid outgoing message size %s', (maxOutgoingMessageSize, { expect }) => {
        expect(() => new WsIoClient('ws://example.test', { maxOutgoingMessageSize })).toThrow(RangeError);
    });

    it('should accept timer durations at the supported limits', ({ expect }) => {
        expect(() => new WsIoClient(
            'ws://example.test',
            {
                connectTimeout: 0,
                maxReconnectDelay: 2 ** 31 - 1,
                reconnectDelay: -0,
            },
        )).not.toThrow();
    });

    it.for([
        [
            1,
            'Event must be a string',
        ],
        [
            '',
            'Event key cannot be empty',
        ],
    ] as const)('should reject event name %j', ([event, message], { expect }) => {
        const client = new WsIoClient('ws://example.test');

        // @ts-expect-error -- JavaScript calls can bypass emit's string key type.
        expect(() => client.emit(event)).toThrow(message);
        // @ts-expect-error -- JavaScript calls can bypass on's string key type.
        expect(() => client.on(event, () => {})).toThrow(message);
        // @ts-expect-error -- JavaScript calls can bypass off's string key type.
        expect(() => client.off(event)).toThrow(message);
    });

    it('should not allow emit before connect starts the runtime', ({ expect }) => {
        const client = new WsIoClient('ws://example.test');

        expect(() => client.emit('event')).toThrow('Cannot emit while the client is not connected');
    });
});
