import { getEnumNumberValues } from '../../_internals/enum';

export type InnerPacket = [WsIoPacketType, null | string, null | WsIoPacketData];
export type WsIoPacketData = ArrayBufferView;

export interface WsIoPacket {
    data?: WsIoPacketData;
    key?: string;
    type: WsIoPacketType;
}

export enum WsIoPacketType {
    Disconnect = 0,
    Event = 1,
    Init = 2,
    Ready = 3,
}

// Constants
const wsIoPacketTypes: readonly unknown[] = getEnumNumberValues(WsIoPacketType);

export const WsIoPacket = Object.freeze({
    fromInner(innerPacket: unknown): WsIoPacket {
        if (!Array.isArray(innerPacket)) throw new TypeError('Invalid packet: expected array');
        const [
            type,
            key,
            data,
        ] = innerPacket as unknown[];

        if (type === undefined) throw new Error('Missing packet type');
        if (!isWsIoPacketType(type)) throw new Error(`Invalid packet type: ${describeValue(type)}`);
        if (key !== null && typeof key !== 'string') throw new Error(`Invalid packet key: ${describeValue(key)}`);
        if (type === WsIoPacketType.Event && !key) throw new Error('Event packet missing key');
        if (data !== null && !ArrayBuffer.isView(data)) throw new Error(`Invalid packet data: ${describeValue(data)}`);

        return {
            data: data ?? undefined,
            key: key ?? undefined,
            type,
        };
    },
    newEvent(event: string, data?: WsIoPacketData): WsIoPacket {
        if (!event) throw new Error('Event key cannot be empty');
        return newPacket(WsIoPacketType.Event, event, data);
    },
    newInit(data?: WsIoPacketData): WsIoPacket {
        return newPacket(WsIoPacketType.Init, undefined, data);
    },
    toInner(packet: WsIoPacket): InnerPacket {
        return [
            packet.type,
            packet.key ?? null,
            packet.data ?? null,
        ];
    },
});

// Functions
function describeValue(value: unknown) {
    return typeof value === 'number' || typeof value === 'string' ? JSON.stringify(value) : typeof value;
}

function isWsIoPacketType(value: unknown): value is WsIoPacketType {
    return wsIoPacketTypes.includes(value);
}

function newPacket(type: WsIoPacketType, key?: string, data?: WsIoPacketData): WsIoPacket {
    return {
        data,
        key,
        type,
    };
}
