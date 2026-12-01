import { runInNewContext } from 'node:vm';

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

describe.concurrent.for(binaryCodecs)('%s packet codec', ([_name, codec]) => {
    it.for([
        {
            input: 'not binary',
            name: 'text',
        },
        {
            input: { byteLength: 8 },
            name: 'an ArrayBuffer lookalike',
        },
        {
            input: new SharedArrayBuffer(8),
            name: 'a bare SharedArrayBuffer',
        },
    ])('should reject $name at the codec boundary', ({ input }, { expect }) => {
        expect(() => codec.decode(input as never)).toThrow('expected binary data');
    });

    it('should keep binary packet data roundtrippable as bytes', ({ expect }) => {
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

    it('should decode a packet from an ArrayBuffer created in another realm', ({ expect }) => {
        const encoded = codec.encode({ type: WsIoPacketType.Ready });
        const bytes = ArrayBuffer.isView(encoded)
            ? new Uint8Array(encoded.buffer, encoded.byteOffset, encoded.byteLength)
            : new Uint8Array(encoded);

        const received = runInNewContext('Uint8Array.from(bytes).buffer', { bytes }) as ArrayBuffer;

        expect(codec.decode(received).type).toBe(WsIoPacketType.Ready);
    });

    it('should decode only the selected bytes of a DataView from another realm', ({ expect }) => {
        const data = codec.encodeData(['payload']);
        const padded = new Uint8Array(data.byteLength + 2);
        padded.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), 1);
        const received = runInNewContext(
            'new DataView(buffer, 1, length)',
            {
                buffer: padded.buffer,
                length: data.byteLength,
            },
        ) as DataView;

        expect(codec.decodeData(received)).toStrictEqual(['payload']);
    });
});
