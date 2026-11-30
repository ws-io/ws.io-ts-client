import {
    decode as msgpackDecode,
    Packr,
} from 'msgpackr';

import { WsIoPacket } from '../';
import type { WsIoPacketData } from '../';
import { packetDataToUint8Array } from '../../../_internals/packet-data';

import type { WsIoPacketCodec } from './';

const encoder = new Packr({
    encodeUndefinedAsNil: true,
    useRecords: false,
});

export const wsIoPacketMsgpackCodec: WsIoPacketCodec = Object.freeze({
    decode: (data) => WsIoPacket.fromInner(msgpackDecode(packetDataToUint8Array(data))),
    decodeData: (bytes: WsIoPacketData): unknown => msgpackDecode(packetDataToUint8Array(bytes)),
    encode: (packet) => encoder.pack(WsIoPacket.toInner(packet)),
    encodeData: (data) => encoder.pack(data),
});
