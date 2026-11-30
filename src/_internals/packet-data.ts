import type { WsIoEncodedPacketData } from '../core/packet/codecs';

const getArrayBufferByteLength = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'byteLength')!.get!;

export function assertEncodedPacketData(data: unknown): asserts data is WsIoEncodedPacketData {
    if (ArrayBuffer.isView(data)) return;
    try {
        // The native getter accepts ArrayBuffers from any realm and rejects SharedArrayBuffers.
        getArrayBufferByteLength.call(data);
    } catch {
        throw new TypeError('Invalid packet format: expected binary data');
    }
}

export function packetDataToUint8Array(data: unknown) {
    assertEncodedPacketData(data);
    if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    return new Uint8Array(data);
}
