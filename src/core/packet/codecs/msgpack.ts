import {
    decode as msgpackDecode,
    encode as msgpackEncode,
} from 'msgpackr';

import { WsIoPacket } from '../';
import type { WsIoPacketData } from '../';
import { packetDataToUint8Array } from '../../../_internals/packet-data';

import type { WsIoPacketCodec } from './';

export const wsIoPacketMsgpackCodec: WsIoPacketCodec = Object.freeze({
    decode: (data) => WsIoPacket.fromInner(msgpackDecode(packetDataToUint8Array(data))),
    decodeData: (bytes: WsIoPacketData): unknown => msgpackDecode(packetDataToUint8Array(bytes)),
    encode: (packet) => msgpackEncode(WsIoPacket.toInner(packet)),
    encodeData: (data) => msgpackEncode(data),
});
