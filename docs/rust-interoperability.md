# Rust event interoperability

Match the TypeScript argument list with a Rust tuple. Omit the payload for zero arguments. Wrap one argument in a one-element tuple, even for an array.

| TypeScript call | Rust handler payload type `D` | Rust `emit` data |
| --- | --- | --- |
| `client.emit('ping')` | `()` | `None::<&()>` |
| `client.emit('count', 42)` | `(u32,)` | `Some(&(42_u32,))` |
| `client.emit('resize', 80, 24)` | `(u32, u32)` | `Some(&(80_u32, 24_u32))` |
| `client.emit('ids', [1, 2])` | `(Vec<u32>,)` | `Some(&(vec![1_u32, 2],))` |
| `client.emit('update', null)` | `(Option<String>,)` | `Some(&(None::<String>,))` |

- Send `bigint` for Rust `i64` and `u64` fields, e.g. `client.emit('time', BigInt(Date.now()))`. Both codecs encode `Date.now()` as a float, which Rust integer fields reject.
- Receive Rust `i64` and `u64` as `number | bigint`. Compact encoding delivers `42_u64` as `42` and `4_294_967_296_u64` as `4294967296n`.
- Use string map keys or send composite keys as key-value pairs. Integer keys become strings. Tuple keys fail to decode and close the session when the event has a listener.
- The MessagePack codec encodes explicit `undefined` as `nil`, including in arrays and object fields. `emit('update', undefined)` decodes in JavaScript as one `null` argument.
