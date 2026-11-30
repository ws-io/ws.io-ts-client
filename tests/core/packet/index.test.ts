import {
    describe,
    it,
} from 'vitest';

import {
    WsIoPacket,
    WsIoPacketType,
} from '../../../src/core/packet';

describe.concurrent('wsIoPacket', () => {
    it('should normalize nullable inner fields to absent public fields', ({ expect }) => {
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

    it('should reject malformed inner packet shape at protocol boundary', ({ expect }) => {
        expect(() => WsIoPacket.fromInner([
            99 as WsIoPacketType,
            null,
            null,
        ])).toThrow('Invalid packet type');

        expect(() => WsIoPacket.fromInner([
            WsIoPacketType.Event,
            1 as never,
            null,
        ])).toThrow('Invalid packet key');

        expect(() => WsIoPacket.fromInner([
            WsIoPacketType.Event,
            '',
            null,
        ])).toThrow('Event packet missing key');

        expect(() => WsIoPacket.fromInner([
            WsIoPacketType.Event,
            'event',
            'bad' as never,
        ])).toThrow('Invalid packet data');

        expect(() => WsIoPacket.fromInner([
            WsIoPacketType.Event,
            'event',
            [
                1,
                2,
                3,
            ] as never,
        ])).toThrow('Invalid packet data');
    });

    it('should reject empty event keys when creating event packets', ({ expect }) => {
        expect(() => WsIoPacket.newEvent('')).toThrow('Event key cannot be empty');
    });
});
