import type { WsIoEncodedPacketData } from '../core/packet/codecs';

export function assertEncodedPacketData(data: unknown): asserts data is WsIoEncodedPacketData {
    if (!(data instanceof ArrayBuffer) && !ArrayBuffer.isView(data)) {
        throw new TypeError('Invalid packet format: expected binary data');
    }
}

export function packetDataToUint8Array(data: unknown) {
    assertEncodedPacketData(data);
    if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    return new Uint8Array(data);
}
