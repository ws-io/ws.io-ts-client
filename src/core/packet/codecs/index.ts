import type {
    WsIoPacket,
    WsIoPacketData,
} from '../';

export type WsIoEncodedPacketData = ArrayBuffer | ArrayBufferView;
export type WsIoPacketCodec = Readonly<{
    /** Receives the original WebSocket message buffer or view. */
    decode: (data: WsIoEncodedPacketData) => WsIoPacket;
    decodeData: (bytes: WsIoPacketData) => unknown;
    /** The returned bytes are sent later, so they must not be overwritten by a subsequent call. */
    encode: (packet: WsIoPacket) => WsIoEncodedPacketData;
    encodeData: (data: unknown) => WsIoPacketData;
}>;
