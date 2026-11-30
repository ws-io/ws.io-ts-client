import type {
    WsIoPacket,
    WsIoPacketData,
} from '../';

export type WsIoEncodedPacketData = ArrayBuffer | ArrayBufferView;
export type WsIoPacketCodec = Readonly<{
    decode: (data: WsIoEncodedPacketData) => WsIoPacket;
    decodeData: (bytes: WsIoPacketData) => unknown;
    encode: (packet: WsIoPacket) => WsIoEncodedPacketData;
    encodeData: (data: unknown) => WsIoPacketData;
}>;
