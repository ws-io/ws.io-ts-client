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
