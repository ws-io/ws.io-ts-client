import {
    describe,
    it,
} from 'vitest';

import {
    WsIoPacket,
    WsIoPacketType,
} from '../../../../src/core/packet';
import type { WsIoPacketCodec } from '../../../../src/core/packet/codecs';
import { wsIoPacketCborCodec } from '../../../../src/core/packet/codecs/cbor';
import { wsIoPacketMsgpackCodec } from '../../../../src/core/packet/codecs/msgpack';

const binaryCodecs: ReadonlyArray<readonly [string, WsIoPacketCodec]> = [
    [
        'cbor',
        wsIoPacketCborCodec,
    ],
    [
        'msgpack',
        wsIoPacketMsgpackCodec,
    ],
];

describe.concurrent('built-in packet codecs', () => {
    it('should reject text packet payloads at the codec boundary', ({ expect }) => {
        expect(() => wsIoPacketMsgpackCodec.decode('not binary' as never)).toThrow(
            'expected binary data',
        );
    });

    it.for(binaryCodecs)('should keep binary %s packet data roundtrippable as bytes', ([_name, codec], { expect }) => {
        const data = codec.encodeData([
            'payload',
            1,
        ]);

        const encodedPacket = codec.encode(WsIoPacket.newEvent('event', data));
        const decoded = codec.decode(encodedPacket);

        expect(decoded).toMatchObject({
            key: 'event',
            type: WsIoPacketType.Event,
        });

        expect(ArrayBuffer.isView(decoded.data)).toBe(true);
        expect(codec.decodeData(decoded.data!)).toStrictEqual([
            'payload',
            1,
        ]);
    });
});
