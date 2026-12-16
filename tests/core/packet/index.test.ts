import {
    describe,
    it,
} from 'vitest';

import {
    WsIoPacket,
    WsIoPacketType,
} from '../../../src/core/packet';

describe.concurrent('wsIoPacket', () => {
    it('should normalize null packet fields to explicit undefined values', ({ expect }) => {
        expect(WsIoPacket.fromInner([
            WsIoPacketType.Ready,
            null,
            null,
        ])).toStrictEqual({
            data: undefined,
            key: undefined,
            type: WsIoPacketType.Ready,
        });
    });

    it.for([
        {
            error: 'Invalid packet: expected array',
            input: {},
            name: 'non-array packet',
        },
        {
            error: 'Missing packet type',
            input: [],
            name: 'empty tuple',
        },
        {
            error: 'Invalid packet type: 99',
            input: [
                99,
                null,
                null,
            ],
            name: 'unknown type',
        },
        {
            error: 'Invalid packet type: "1"',
            input: [
                '1',
                null,
                null,
            ],
            name: 'string type',
        },
        {
            error: 'Invalid packet key: 1',
            input: [
                WsIoPacketType.Event,
                1,
                null,
            ],
            name: 'numeric key',
        },
        {
            error: 'Invalid packet key: undefined',
            input: [WsIoPacketType.Ready],
            name: 'omitted key',
        },
        {
            error: 'Event packet missing key',
            input: [
                WsIoPacketType.Event,
                '',
                null,
            ],
            name: 'empty event key',
        },
        {
            error: 'Event packet missing key',
            input: [
                WsIoPacketType.Event,
                null,
                null,
            ],
            name: 'null event key',
        },
        {
            error: 'Invalid packet data: undefined',
            input: [
                WsIoPacketType.Ready,
                null,
            ],
            name: 'omitted data',
        },
        {
            error: 'Invalid packet data: undefined',
            input: [
                WsIoPacketType.Ready,
                null,
                undefined,
            ],
            name: 'explicit undefined data',
        },
        {
            error: 'Invalid packet data: "bad"',
            input: [
                WsIoPacketType.Event,
                'event',
                'bad',
            ],
            name: 'text data',
        },
        {
            error: 'Invalid packet data: object',
            input: [
                WsIoPacketType.Event,
                'event',
                [
                    1,
                    2,
                    3,
                ],
            ],
            name: 'array data',
        },
    ])('should reject $name at the packet boundary', ({ error, input }, { expect }) => {
        expect(() => WsIoPacket.fromInner(input)).toThrow(error);
    });

    it('should reject empty event keys when creating event packets', ({ expect }) => {
        expect(() => WsIoPacket.newEvent('')).toThrow('Event key cannot be empty');
    });
});
