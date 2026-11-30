# ws.io-client

[![npm version][npm-version-src]][npm-version-href]
[![npm downloads][npm-downloads-src]][npm-downloads-href]
[![Node.js][node-src]][node-href]
[![codecov][codecov-src]][codecov-href]
[![License][license-src]][license-href]

Event-based WebSocket client for [ws.io-rs](https://github.com/ws-io/ws.io-rs) servers with automatic reconnection and buffered emits. ESM only and built on the global `WebSocket`, so it runs on Node.js, Bun, and browsers; packet transformers are not supported, so the server namespace must keep the default no-op transformer.

- [✨ Release Notes](./CHANGELOG.md)

## Installation

```bash
pnpm add ws.io-client
```

## Optional Peer Dependencies

| Package | Enables |
| --- | --- |
| `cbor-x` | CBOR codec from `ws.io-client/core/packet/codecs/cbor` (MessagePack is the default) |

## Rust event interoperability

Use the same codec on both ends. For `emit(event, ...args)`, the outer array holds the argument list. Zero arguments omit the payload. In Rust, wrap a single argument in a one-element tuple, including when the argument is itself an array.

| TypeScript call | Rust handler payload type `D` | Rust `emit` data for the same arguments |
| --- | --- | --- |
| `client.emit('ping')` | `()` | `None::<&()>` |
| `client.emit('count', 42)` | `(u32,)` | `Some(&(42_u32,))` |
| `client.emit('resize', 80, 24)` | `(u32, u32)` | `Some(&(80_u32, 24_u32))` |
| `client.emit('ids', [1, 2])` | `(Vec<u32>,)` | `Some(&(vec![1_u32, 2],))` |
| `client.emit('update', null)` | `(Option<String>,)` | `Some(&(None::<String>,))` |

### Values in both codecs

- Send `bigint` from TypeScript for Rust `i64` or `u64` fields. For a `(u64,)` handler, use `client.emit('time', BigInt(Date.now()))`. A current millisecond timestamp sent as a JS `number` encodes as a float, which Rust integer fields reject.
- Type incoming Rust `i64` and `u64` fields as `number | bigint` in TypeScript. Rust uses compact integer encodings, so `42_u64` arrives as `42` and `4_294_967_296_u64` as `4294967296n`. Use `BigInt(value)` when the handler needs a consistent integer type.
- Use string keys for maps sent from Rust. Integer keys become JavaScript string keys (e.g. `7` becomes `"7"`). Tuple keys fail to decode and close the session if the event has a listener. For tuple keys, send an array of key-value pairs.

### MessagePack values

- An explicit `undefined` encodes as `nil` and decodes as `null` in JavaScript, including in arrays and object fields. `emit('update', undefined)` sends one argument.

## Stopping automatic reconnection

Session cleanup waits for the configured `onSessionCloseHandler`. Awaiting or returning `session.client.disconnect()` inside that hook makes shutdown wait until `onSessionCloseHandlerTimeout` expires.

To stop reconnecting when a session closes, use a `client.onSessionClose` listener. It runs after the cleanup hook completes or times out, and shutdown can finish while the listener awaits `disconnect()`.

```ts
client.onSessionClose(async (client) => {
    if (shouldStopReconnecting()) await client.disconnect();
});
```

## License

[MIT License](./LICENSE)

<!-- Badges -->
[npm-version-href]: https://npmjs.com/package/ws.io-client
[npm-version-src]: https://img.shields.io/npm/v/ws.io-client/latest.svg?colorA=18181b&colorB=28cf8d&style=flat

[npm-downloads-href]: https://npmjs.com/package/ws.io-client
[npm-downloads-src]: https://img.shields.io/npm/dm/ws.io-client.svg?colorA=18181b&colorB=28cf8d&style=flat

[node-href]: ./package.json
[node-src]: https://img.shields.io/node/v/ws.io-client?colorA=18181b&colorB=28cf8d&style=flat

[codecov-href]: https://codecov.io/gh/ws-io/ws.io-ts-client
[codecov-src]: https://codecov.io/gh/ws-io/ws.io-ts-client/graph/badge.svg

[license-href]: https://github.com/ws-io/ws.io-ts-client/blob/main/LICENSE
[license-src]: https://img.shields.io/github/license/ws-io/ws.io-ts-client?colorA=18181b&colorB=28cf8d&style=flat
