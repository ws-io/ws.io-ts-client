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

    it('should reject relative URLs when there is no page location to resolve against', ({ expect }) => {
        expect(() => new WsIoClient('/app')).toThrow(TypeError);
    });

    it('should reject namespace paths outside the whitelist', ({ expect }) => {
        expect(() => new WsIoClient('ws://example.test/世界')).toThrow('Invalid path: /%E4%B8%96%E7%95%8C');
        expect(() => new WsIoClient('ws://example.test/a+b')).toThrow('Invalid path: /a+b');
        expect(() => new WsIoClient('ws://example.test/a-b_c.d/E9')).not.toThrow();
    });

    it.for([
        '/世界',
        '/😀',
        '/a%20b',
        '/a/../b',
        '/a\\b',
        '/a\tb',
        '/a\nb',
    ])('should reject invalid request path %j before URL rewriting', (requestPath, { expect }) => {
        expect(() => new WsIoClient('ws://example.test/test', { requestPath })).toThrow('Invalid path:');
    });

    it('should reject out-of-range or non-numeric durations', ({ expect }) => {
        for (const value of [
            -1,
            Number.NaN,
            Infinity,
            2 ** 31,
        ]) {
            expect(() => new WsIoClient('ws://example.test', { connectTimeout: value })).toThrow(RangeError);
            expect(() => new WsIoClient('ws://example.test', { maxReconnectDelay: value })).toThrow(RangeError);
        }

        expect(() => new WsIoClient('ws://example.test', { reconnectDelay: '1' as never })).toThrow(TypeError);
        expect(() => new WsIoClient('ws://example.test', { pingInterval: 0 })).toThrow(RangeError);
        for (const value of [
            0,
            1.5,
            Infinity,
        ]) {
            expect(() => new WsIoClient('ws://example.test', { maxOutgoingMessageSize: value })).toThrow(RangeError);
        }

        expect(() => new WsIoClient(
            'ws://example.test',
            {
                connectTimeout: 0,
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

        // @ts-expect-error -- The numeric test case also exercises the JavaScript caller's runtime guard.
        expect(() => client.emit(event)).toThrow(message);
        // @ts-expect-error -- on rejects the same numeric key.
        expect(() => client.on(event, () => {})).toThrow(message);
        // @ts-expect-error -- off rejects the same numeric key.
        expect(() => client.off(event)).toThrow(message);
    });

    it('should not allow emit before connect starts the runtime', ({ expect }) => {
        const client = new WsIoClient('ws://example.test');

        expect(() => client.emit('event')).toThrow('Cannot emit while the client is not connected');
    });
});
