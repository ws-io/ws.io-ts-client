import {
    decode as cborDecode,
    encode as cborEncode,
} from 'cbor-x';

import { WsIoPacket } from '../';
import type { WsIoPacketData } from '../';
import { packetDataToUint8Array } from '../../../_internals/packet-data';

import type { WsIoPacketCodec } from './';

export const wsIoPacketCborCodec: WsIoPacketCodec = Object.freeze({
    decode: (data) => WsIoPacket.fromInner(cborDecode(packetDataToUint8Array(data))),
    decodeData: (bytes: WsIoPacketData): unknown => cborDecode(packetDataToUint8Array(bytes)),
    encode: (packet) => cborEncode(WsIoPacket.toInner(packet)),
    encodeData: (data) => cborEncode(data),
});
