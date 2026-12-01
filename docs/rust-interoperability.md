# Rust event interoperability

The payload for `emit(event, ...args)` is the argument list. Zero arguments omit the payload. In Rust, wrap a single argument in a one-element tuple, including when the argument is itself an array.

| TypeScript call | Rust handler payload type `D` | Rust `emit` data |
| --- | --- | --- |
| `client.emit('ping')` | `()` | `None::<&()>` |
| `client.emit('count', 42)` | `(u32,)` | `Some(&(42_u32,))` |
| `client.emit('resize', 80, 24)` | `(u32, u32)` | `Some(&(80_u32, 24_u32))` |
| `client.emit('ids', [1, 2])` | `(Vec<u32>,)` | `Some(&(vec![1_u32, 2],))` |
| `client.emit('update', null)` | `(Option<String>,)` | `Some(&(None::<String>,))` |

- Send `bigint` for Rust `i64` and `u64` fields, e.g. `client.emit('time', BigInt(Date.now()))`. Both codecs encode a current millisecond timestamp passed as a JavaScript `number` as a float, which Rust integer fields reject.
- Type incoming Rust `i64` and `u64` fields as `number | bigint`. Rust uses compact integer encodings, so `42_u64` arrives as `42` and `4_294_967_296_u64` as `4294967296n`.
- Use string keys for maps sent from Rust. Integer keys become JavaScript string keys. Tuple keys fail to decode and close the session if the event has a listener. Send key-value pairs for composite keys.
- With MessagePack, `emit('update', undefined)` sends one argument encoded as `nil`. It decodes as `null` in JavaScript, including inside arrays and object fields.
