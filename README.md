# ws.io-client

[![npm version][npm-version-src]][npm-version-href]
[![npm downloads][npm-downloads-src]][npm-downloads-href]
[![Node.js][node-src]][node-href]
[![codecov][codecov-src]][codecov-href]
[![License][license-src]][license-href]

Event-based WebSocket client for [ws.io-rs](https://github.com/ws-io/ws.io-rs) servers with automatic reconnection and buffered emits. This ESM package uses the global `WebSocket` on Node.js, Bun, and browsers. Configure the server namespace with the same codec as the client and the default no-op transformer.

- [✨ Release Notes](./CHANGELOG.md)

## Installation

```bash
pnpm add ws.io-client
```

<!-- Drop this section if the package has no optional peer dependencies. -->
## Optional Peer Dependencies

| Package | Enables |
| --- | --- |
| `cbor-x` | CBOR codec from `ws.io-client/core/packet/codecs/cbor` |

## Usage

```ts
import { WsIoClient } from 'ws.io-client';

// The URL path selects the server namespace; the HTTP request path comes from the `requestPath` config.
const client = new WsIoClient('wss://example.com/chat');
await client.connect();
```

## Links

- [Client configuration and lifecycle hooks](./src/types/config.ts)
- [Rust event interoperability](./docs/rust-interoperability.md)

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
