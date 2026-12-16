import type {
    WsIoPacket,
    WsIoPacketData,
} from '../';

export type WsIoEncodedPacketData = ArrayBuffer | ArrayBufferView;
export type WsIoPacketCodec = Readonly<{
    /** Receives the original WebSocket message buffer or view. */
    decode: (data: WsIoEncodedPacketData) => WsIoPacket;
    decodeData: (bytes: WsIoPacketData) => unknown;
    /** Preserve returned bytes across calls because the client queues them for later transmission. */
    encode: (packet: WsIoPacket) => WsIoEncodedPacketData;
    encodeData: (data: unknown) => WsIoPacketData;
}>;
