# Changelog

## v1.2.1

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v1.2.0...v1.2.1)

### 🏡 Chore

- Upgrade deps ([5e31ae9](https://github.com/ws-io/ws.io-ts-client/commit/5e31ae9))
- Upgrade deps ([cff18b5](https://github.com/ws-io/ws.io-ts-client/commit/cff18b5))

### ❤️ Contributors

- Kiki-kanri

## v1.2.0

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v1.1.0...v1.2.0)

### 🚀 Enhancements

- **client:** Expose the ready session ([6340fcc](https://github.com/ws-io/ws.io-ts-client/commit/6340fcc))

### ❤️ Contributors

- Kiki-kanri

## v1.1.0

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v1.0.2...v1.1.0)

### 🚀 Enhancements

- **session:** Add unqueued session emit ([f0a060a](https://github.com/ws-io/ws.io-ts-client/commit/f0a060a))

### 🏡 Chore

- Upgrade deps ([591f46f](https://github.com/ws-io/ws.io-ts-client/commit/591f46f))

### ❤️ Contributors

- Kiki-kanri

## v1.0.2

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v1.0.1...v1.0.2)

### 🩹 Fixes

- **generate-package-exports:** Verify exports when TMPDIR is a symlink ([b796967](https://github.com/ws-io/ws.io-ts-client/commit/b796967))
- **upgrade-dependencies:** Match the -c flag with " $* " ([99deb48](https://github.com/ws-io/ws.io-ts-client/commit/99deb48))
- **runtime:** Stop only the run a server Disconnect arrived on ([828bbf1](https://github.com/ws-io/ws.io-ts-client/commit/828bbf1))
- **session:** Decode the Init payload only when an init handler reads it ([855a5e4](https://github.com/ws-io/ws.io-ts-client/commit/855a5e4))
- **session:** Run session close hooks only for sessions whose WebSocket opened ([5ce3237](https://github.com/ws-io/ws.io-ts-client/commit/5ce3237))
- **session:** Log event handler failures at debug level like ws.io-rs ([bbab707](https://github.com/ws-io/ws.io-ts-client/commit/bbab707))

### 📖 Documentation

- **readme:** Trim to install, peers and a minimal usage example ([616d213](https://github.com/ws-io/ws.io-ts-client/commit/616d213))

### 📦 Build

- **tsdown:** Use a glob entry so every src file becomes a subpath export ([49bedc5](https://github.com/ws-io/ws.io-ts-client/commit/49bedc5))

### 🏡 Chore

- Upgrade deps ([029dc79](https://github.com/ws-io/ws.io-ts-client/commit/029dc79))
- Upgrade deps ([e30e3b7](https://github.com/ws-io/ws.io-ts-client/commit/e30e3b7))
- Upgrade deps ([755f6ab](https://github.com/ws-io/ws.io-ts-client/commit/755f6ab))
- **package:** Prefill author ([3cf91e7](https://github.com/ws-io/ws.io-ts-client/commit/3cf91e7))
- Upgrade deps ([660a3a9](https://github.com/ws-io/ws.io-ts-client/commit/660a3a9))
- Upgrade deps ([61353c2](https://github.com/ws-io/ws.io-ts-client/commit/61353c2))

### ✅ Tests

- Strengthen tests and tighten docs ([1d6d3ab](https://github.com/ws-io/ws.io-ts-client/commit/1d6d3ab))

### ❤️ Contributors

- Kiki-kanri

## v1.0.1

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v1.0.0...v1.0.1)

### 💅 Refactors

- Tidy up `scripts/generate-package-exports.ts` ([81691a0](https://github.com/ws-io/ws.io-ts-client/commit/81691a0))
- Simplify package export subpath handling ([3da4956](https://github.com/ws-io/ws.io-ts-client/commit/3da4956))

### 🏡 Chore

- **package:** Add description and keywords ([538c406](https://github.com/ws-io/ws.io-ts-client/commit/538c406))
- Update vitest config ([b3dbdb3](https://github.com/ws-io/ws.io-ts-client/commit/b3dbdb3))
- Remove eslint `--concurrency=auto` args ([ca971d9](https://github.com/ws-io/ws.io-ts-client/commit/ca971d9))
- Upgrade deps ([1365413](https://github.com/ws-io/ws.io-ts-client/commit/1365413))
- Update vscode settings ([aec3565](https://github.com/ws-io/ws.io-ts-client/commit/aec3565))
- Update editorconfig ([0e1168c](https://github.com/ws-io/ws.io-ts-client/commit/0e1168c))
- Update fam script ([205d65b](https://github.com/ws-io/ws.io-ts-client/commit/205d65b))
- **scripts:** Unify the shell script header ([8d787db](https://github.com/ws-io/ws.io-ts-client/commit/8d787db))
- **pnpm:** Disable workspace skills ([338b8c9](https://github.com/ws-io/ws.io-ts-client/commit/338b8c9))
- Upgrade deps ([c67e83b](https://github.com/ws-io/ws.io-ts-client/commit/c67e83b))

### ❤️ Contributors

- Kiki-kanri

## v1.0.0

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.7.0...v1.0.0)

### 🚀 Enhancements

- Add jittered reconnect backoff ([a42e0a2](https://github.com/ws-io/ws.io-ts-client/commit/a42e0a2))
- ⚠️  Harden runtime lifecycle, validate config, and return off functions from on ([97baacd](https://github.com/ws-io/ws.io-ts-client/commit/97baacd))
- Accept http(s) and relative URLs like the browser WebSocket constructor ([32c1a6c](https://github.com/ws-io/ws.io-ts-client/commit/32c1a6c))
- Tell session ready handlers whether the session is a reconnect ([1f919ed](https://github.com/ws-io/ws.io-ts-client/commit/1f919ed))

### 🔥 Performance

- **async-queue:** Buffer values in fixed-size chunks ([d350421](https://github.com/ws-io/ws.io-ts-client/commit/d350421))
- **client:** Release listener and session references sooner ([bbd62ad](https://github.com/ws-io/ws.io-ts-client/commit/bbd62ad))

### 🩹 Fixes

- Type parsed JSON and exports callback without any in scripts ([eb7fc35](https://github.com/ws-io/ws.io-ts-client/commit/eb7fc35))
- **types:** Restrict client event keys to strings ([ae8fbbb](https://github.com/ws-io/ws.io-ts-client/commit/ae8fbbb))
- **session:** Reconnect when the WebSocket close handshake stalls ([94efc4d](https://github.com/ws-io/ws.io-ts-client/commit/94efc4d))
- **session:** Snapshot ready listeners before invoking the ready hook ([021804d](https://github.com/ws-io/ws.io-ts-client/commit/021804d))
- **client:** Reject WebSocket URL fragments at construction ([af9e964](https://github.com/ws-io/ws.io-ts-client/commit/af9e964))
- **msgpack:** ⚠️  Encode explicit undefined values as nil ([300b0f0](https://github.com/ws-io/ws.io-ts-client/commit/300b0f0))
- **client:** Cancel pending init on close and handle browser URLs and buffers correctly ([df3925a](https://github.com/ws-io/ws.io-ts-client/commit/df3925a))
- **client:** ⚠️  Lower default maxOutgoingMessageSize to 4 MiB ([2029abd](https://github.com/ws-io/ws.io-ts-client/commit/2029abd))

### 💅 Refactors

- **packet:** ⚠️  Validate decoded packets from unknown input ([cb8716f](https://github.com/ws-io/ws.io-ts-client/commit/cb8716f))
- **types:** ⚠️  Replace any in event maps and handlers with sound types ([17365ca](https://github.com/ws-io/ws.io-ts-client/commit/17365ca))
- Drop section comments and avoid an extra array per event dispatch ([39fa0b4](https://github.com/ws-io/ws.io-ts-client/commit/39fa0b4))
- **session:** Move status transitions into the session ([b075c2e](https://github.com/ws-io/ws.io-ts-client/commit/b075c2e))
- **packet:** Simplify packet construction and codec typings ([a6a9ddf](https://github.com/ws-io/ws.io-ts-client/commit/a6a9ddf))
- **client:** Clarify reconnect state and session lifecycle comments ([b681cf9](https://github.com/ws-io/ws.io-ts-client/commit/b681cf9))
- **build:** Clarify the package export subpath map ([ca36ef3](https://github.com/ws-io/ws.io-ts-client/commit/ca36ef3))

### 📖 Documentation

- Update README ([f926201](https://github.com/ws-io/ws.io-ts-client/commit/f926201))
- Update README ([74ca8af](https://github.com/ws-io/ws.io-ts-client/commit/74ca8af))
- Restructure README template ([225cd69](https://github.com/ws-io/ws.io-ts-client/commit/225cd69))
- Drop codecov token from README badge template ([09df1e6](https://github.com/ws-io/ws.io-ts-client/commit/09df1e6))
- Rewrite README from the package template ([9b658bc](https://github.com/ws-io/ws.io-ts-client/commit/9b658bc))
- **client:** Explain how to stop reconnection after a session closes ([e605f32](https://github.com/ws-io/ws.io-ts-client/commit/e605f32))
- **client:** Publish Rust interoperability guidance and clarify lifecycle hooks ([f6bebc5](https://github.com/ws-io/ws.io-ts-client/commit/f6bebc5))

### 🏡 Chore

- Forbid devDependency imports in published files ([8a236af](https://github.com/ws-io/ws.io-ts-client/commit/8a236af))
- Upgrade deps ([3384831](https://github.com/ws-io/ws.io-ts-client/commit/3384831))
- Remove MIGRATION docs ([60ff120](https://github.com/ws-io/ws.io-ts-client/commit/60ff120))
- Upgrade deps ([f63aad5](https://github.com/ws-io/ws.io-ts-client/commit/f63aad5))

### ✅ Tests

- Restore spies and unstub envs and globals between tests ([f9b38cc](https://github.com/ws-io/ws.io-ts-client/commit/f9b38cc))
- Satisfy lint rules for mocks, casts and conditional expects ([1104744](https://github.com/ws-io/ws.io-ts-client/commit/1104744))
- Mirror the src layout and share websocket fakes ([4d9bdcc](https://github.com/ws-io/ws.io-ts-client/commit/4d9bdcc))
- Parameterize input-only cases and cover connect concurrency and reconnect backoff ([84c1add](https://github.com/ws-io/ws.io-ts-client/commit/84c1add))
- **packet:** Cover malformed tuples and cross-realm binary data ([e9a2af8](https://github.com/ws-io/ws.io-ts-client/commit/e9a2af8))
- **client:** Synchronize session tests and cover lifecycle edge cases ([22cd1cc](https://github.com/ws-io/ws.io-ts-client/commit/22cd1cc))

#### ⚠️ Breaking Changes

- ⚠️  Harden runtime lifecycle, validate config, and return off functions from on ([97baacd](https://github.com/ws-io/ws.io-ts-client/commit/97baacd))
- **msgpack:** ⚠️  Encode explicit undefined values as nil ([300b0f0](https://github.com/ws-io/ws.io-ts-client/commit/300b0f0))
- **client:** ⚠️  Lower default maxOutgoingMessageSize to 4 MiB ([2029abd](https://github.com/ws-io/ws.io-ts-client/commit/2029abd))
- **packet:** ⚠️  Validate decoded packets from unknown input ([cb8716f](https://github.com/ws-io/ws.io-ts-client/commit/cb8716f))
- **types:** ⚠️  Replace any in event maps and handlers with sound types ([17365ca](https://github.com/ws-io/ws.io-ts-client/commit/17365ca))

### ❤️ Contributors

- Kiki-kanri

## v0.7.0

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.6.5...v0.7.0)

### 💅 Refactors

- Satisfy the stricter type-aware lint rules ([da9eb38](https://github.com/ws-io/ws.io-ts-client/commit/da9eb38))

### 📦 Build

- Require Node.js 24.15.0 and target ES2025 ([5563821](https://github.com/ws-io/ws.io-ts-client/commit/5563821))

### 🏡 Chore

- Enable eslint cache and concurrency in lint scripts ([4398cae](https://github.com/ws-io/ws.io-ts-client/commit/4398cae))
- Upgrade deps ([9f1eb60](https://github.com/ws-io/ws.io-ts-client/commit/9f1eb60))
- Require a clean working tree for release ([3a64221](https://github.com/ws-io/ws.io-ts-client/commit/3a64221))
- Upgrade deps ([3981d24](https://github.com/ws-io/ws.io-ts-client/commit/3981d24))
- Exclude `@kikiutils/tsconfigs` from the minimum release age ([1c89d62](https://github.com/ws-io/ws.io-ts-client/commit/1c89d62))
- ⚠️  Upgrade deps ([c12838a](https://github.com/ws-io/ws.io-ts-client/commit/c12838a))

### 🤖 CI

- Rewrite test and coverage workflow ([c74a01e](https://github.com/ws-io/ws.io-ts-client/commit/c74a01e))

#### ⚠️ Breaking Changes

- ⚠️  Upgrade deps ([c12838a](https://github.com/ws-io/ws.io-ts-client/commit/c12838a))

### ❤️ Contributors

- Kiki-kanri

## v0.6.5

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.6.4...v0.6.5)

### 🩹 Fixes

- **client:** Handle runtime and session errors explicitly ([0fecc08](https://github.com/ws-io/ws.io-ts-client/commit/0fecc08))

### 📦 Build

- Generate scoped wildcard package exports from entries ([051558a](https://github.com/ws-io/ws.io-ts-client/commit/051558a))

### 🏡 Chore

- Update ignore files ([aceb847](https://github.com/ws-io/ws.io-ts-client/commit/aceb847))
- Upgrade deps ([d721631](https://github.com/ws-io/ws.io-ts-client/commit/d721631))

### ❤️ Contributors

- Kiki-kanri

## v0.6.4

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.6.3...v0.6.4)

### 💅 Refactors

- **scripts:** Rename peer dependency metadata updater to sync ([cc094ef](https://github.com/ws-io/ws.io-ts-client/commit/cc094ef))

### 🏡 Chore

- Lint code ([ee81f39](https://github.com/ws-io/ws.io-ts-client/commit/ee81f39))
- Upgrade deps and lint code ([dccd90c](https://github.com/ws-io/ws.io-ts-client/commit/dccd90c))

### ❤️ Contributors

- Kiki-kanri

## v0.6.3

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.6.2...v0.6.3)

### 💅 Refactors

- Move implementation details into internal modules ([c0b254b](https://github.com/ws-io/ws.io-ts-client/commit/c0b254b))

### 📦 Build

- Simplify tsdown configuration and add type validation ([5ba0dcb](https://github.com/ws-io/ws.io-ts-client/commit/5ba0dcb))

### 🏡 Chore

- Update pnpm config ([17fefba](https://github.com/ws-io/ws.io-ts-client/commit/17fefba))
- Refine template export exclusions and script entrypoint ([4ffddaa](https://github.com/ws-io/ws.io-ts-client/commit/4ffddaa))
- Lint code ([1c5c42d](https://github.com/ws-io/ws.io-ts-client/commit/1c5c42d))

### ❤️ Contributors

- Kiki-kanri

## v0.6.2

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.6.1...v0.6.2)

### 🩹 Fixes

- **types:** Preserve event generics in session config callbacks ([b4d9cb7](https://github.com/ws-io/ws.io-ts-client/commit/b4d9cb7))

### 🏡 Chore

- Upgrade deps ([af50c9e](https://github.com/ws-io/ws.io-ts-client/commit/af50c9e))

### ❤️ Contributors

- Kiki-kanri

## v0.6.1

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.6.0...v0.6.1)

### 🚀 Enhancements

- **client:** Add session ready and close listeners ([932198f](https://github.com/ws-io/ws.io-ts-client/commit/932198f))

### 📦 Build

- Pin TypeScript override and organize maintenance scripts ([b878c55](https://github.com/ws-io/ws.io-ts-client/commit/b878c55))

### 🏡 Chore

- Upgrade deps ([bb12b9b](https://github.com/ws-io/ws.io-ts-client/commit/bb12b9b))

### 🎨 Styles

- Order readonly class members before mutable ones ([33ce649](https://github.com/ws-io/ws.io-ts-client/commit/33ce649))

### ❤️ Contributors

- Kiki-kanri

## v0.6.0

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.5.0...v0.6.0)

### 🩹 Fixes

- **namespace:** ⚠️  Reject unsupported namespace characters ([028a934](https://github.com/ws-io/ws.io-ts-client/commit/028a934))
- **path:** ⚠️  Validate namespace and request paths consistently ([657c841](https://github.com/ws-io/ws.io-ts-client/commit/657c841))

#### ⚠️ Breaking Changes

- **namespace:** ⚠️  Reject unsupported namespace characters ([028a934](https://github.com/ws-io/ws.io-ts-client/commit/028a934))
- **path:** ⚠️  Validate namespace and request paths consistently ([657c841](https://github.com/ws-io/ws.io-ts-client/commit/657c841))

### ❤️ Contributors

- Kiki-kanri

## v0.5.0

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.4.1...v0.5.0)

### 🩹 Fixes

- **deps:** Pin TypeScript ESLint plugin to avoid false positives ([eadca5a](https://github.com/ws-io/ws.io-ts-client/commit/eadca5a))
- Throw TypeError for non-string event keys ([2833a10](https://github.com/ws-io/ws.io-ts-client/commit/2833a10))
- ⚠️  Normalize namespace and request paths consistently ([0edfa84](https://github.com/ws-io/ws.io-ts-client/commit/0edfa84))

### 🏡 Chore

- Update ignore files ([d91f81e](https://github.com/ws-io/ws.io-ts-client/commit/d91f81e))
- Update `modify-files-permissions.sh` ([e5d2bee](https://github.com/ws-io/ws.io-ts-client/commit/e5d2bee))
- Update `pnpm-workspace.yaml` ([307ba57](https://github.com/ws-io/ws.io-ts-client/commit/307ba57))
- Remove `@typescript-eslint/eslint-plugin` from `overrides` ([9a7922a](https://github.com/ws-io/ws.io-ts-client/commit/9a7922a))
- Update `minimumReleaseAgeExcludes` ([362ebd7](https://github.com/ws-io/ws.io-ts-client/commit/362ebd7))
- Lint code ([d781b33](https://github.com/ws-io/ws.io-ts-client/commit/d781b33))

#### ⚠️ Breaking Changes

- ⚠️  Normalize namespace and request paths consistently ([0edfa84](https://github.com/ws-io/ws.io-ts-client/commit/0edfa84))

### ❤️ Contributors

- Kiki-kanri

## v0.4.1

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.4.0...v0.4.1)

### 🩹 Fixes

- **session:** Stop event dispatch when closing ([b9d4337](https://github.com/ws-io/ws.io-ts-client/commit/b9d4337))

### 🏡 Chore

- Add `pnpm-workspace.yaml` ([bcd3c17](https://github.com/ws-io/ws.io-ts-client/commit/bcd3c17))
- Update `pnpm-workspace.yaml` ([fe5e43f](https://github.com/ws-io/ws.io-ts-client/commit/fe5e43f))
- Update `pnpm-workspace.yaml` ([5f000dd](https://github.com/ws-io/ws.io-ts-client/commit/5f000dd))
- Upgrade deps ([4f0b8da](https://github.com/ws-io/ws.io-ts-client/commit/4f0b8da))
- Update `.gitignore` ([87bd40c](https://github.com/ws-io/ws.io-ts-client/commit/87bd40c))
- Upgrade deps ([8cda9b2](https://github.com/ws-io/ws.io-ts-client/commit/8cda9b2))
- Upgrade deps ([4ebb83b](https://github.com/ws-io/ws.io-ts-client/commit/4ebb83b))

### ✅ Tests

- **session:** Run lifecycle tests sequentially to avoid mock interference ([bc9f03a](https://github.com/ws-io/ws.io-ts-client/commit/bc9f03a))

### ❤️ Contributors

- Kiki-kanri

## v0.4.0

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.3.10...v0.4.0)

### 🚀 Enhancements

- **protocol:** ⚠️  Switch TypeScript client to binary MsgPack ([dc671c6](https://github.com/ws-io/ws.io-ts-client/commit/dc671c6))

### 🩹 Fixes

- Support binary packet data in codecs ([3e095d7](https://github.com/ws-io/ws.io-ts-client/commit/3e095d7))
- Align binary codec transport types ([56868ef](https://github.com/ws-io/ws.io-ts-client/commit/56868ef))
- ⚠️  Preserve per-connection event ordering ([458b975](https://github.com/ws-io/ws.io-ts-client/commit/458b975))
- ⚠️  Enforce event-key validation and remove dead runtime code ([8a2849f](https://github.com/ws-io/ws.io-ts-client/commit/8a2849f))

### 📖 Documentation

- Add TypeScript migration guide ([f012dc5](https://github.com/ws-io/ws.io-ts-client/commit/f012dc5))

### 🏡 Chore

- Ignore local AI tooling artifacts ([7cf272b](https://github.com/ws-io/ws.io-ts-client/commit/7cf272b))
- Update `modify-files-permissions.sh` ([c56f31f](https://github.com/ws-io/ws.io-ts-client/commit/c56f31f))
- Update `modify-files-permissions.sh` ([249c4c8](https://github.com/ws-io/ws.io-ts-client/commit/249c4c8))
- Update `modify-files-permissions.sh` ([4c193c3](https://github.com/ws-io/ws.io-ts-client/commit/4c193c3))
- Update `.gitignore` ([5d5bbc5](https://github.com/ws-io/ws.io-ts-client/commit/5d5bbc5))
- Upgrade deps ([f485a46](https://github.com/ws-io/ws.io-ts-client/commit/f485a46))
- Upgrade deps ([73b585e](https://github.com/ws-io/ws.io-ts-client/commit/73b585e))
- Move code block order ([ba428cf](https://github.com/ws-io/ws.io-ts-client/commit/ba428cf))

#### ⚠️ Breaking Changes

- **protocol:** ⚠️  Switch TypeScript client to binary MsgPack ([dc671c6](https://github.com/ws-io/ws.io-ts-client/commit/dc671c6))
- ⚠️  Preserve per-connection event ordering ([458b975](https://github.com/ws-io/ws.io-ts-client/commit/458b975))
- ⚠️  Enforce event-key validation and remove dead runtime code ([8a2849f](https://github.com/ws-io/ws.io-ts-client/commit/8a2849f))

### ❤️ Contributors

- Kiki-kanri

## v0.3.10

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.3.9...v0.3.10)

### 🚀 Enhancements

- Add client timeout controls ([86d5c04](https://github.com/ws-io/ws.io-ts-client/commit/86d5c04))

### 🩹 Fixes

- Prevent buffered emit missed wakeup ([a7c59d4](https://github.com/ws-io/ws.io-ts-client/commit/a7c59d4))

### 🏡 Chore

- Add `.gitattributes` ([4645112](https://github.com/ws-io/ws.io-ts-client/commit/4645112))
- Add `.omx/` to `.gitignore` ([a9a8cfa](https://github.com/ws-io/ws.io-ts-client/commit/a9a8cfa))
- Update scripts ([723523c](https://github.com/ws-io/ws.io-ts-client/commit/723523c))
- Upgrade deps ([1b452b4](https://github.com/ws-io/ws.io-ts-client/commit/1b452b4))
- Upgrade deps ([bf43b64](https://github.com/ws-io/ws.io-ts-client/commit/bf43b64))

### 🤖 CI

- Update node versions ([8f4edfd](https://github.com/ws-io/ws.io-ts-client/commit/8f4edfd))

### ❤️ Contributors

- Kiki-kanri

## v0.3.9

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.3.8...v0.3.9)

### 🩹 Fixes

- Resolve type errors ([6c3658a](https://github.com/ws-io/ws.io-ts-client/commit/6c3658a))

### 🏡 Chore

- Update vscode settings ([7b2f6f9](https://github.com/ws-io/ws.io-ts-client/commit/7b2f6f9))
- Update eslint config ([77a5f00](https://github.com/ws-io/ws.io-ts-client/commit/77a5f00))
- Update deps, tsdown config and package scripts ([5ada952](https://github.com/ws-io/ws.io-ts-client/commit/5ada952))
- Update deps and configs ([6082b0e](https://github.com/ws-io/ws.io-ts-client/commit/6082b0e))
- Rename `waitWithTimeout` fn `promise` param to `promisable` ([f8fc160](https://github.com/ws-io/ws.io-ts-client/commit/f8fc160))

### ❤️ Contributors

- Kiki-kanri

## v0.3.8

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.3.7...v0.3.8)

### 🏡 Chore

- Update deps ([f7e3aa6](https://github.com/ws-io/ws.io-ts-client/commit/f7e3aa6))

### ❤️ Contributors

- Kiki-kanri

## v0.3.7

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.3.6...v0.3.7)

### 🩹 Fixes

- Adjust `customExports` order in `tsdown.config` to move wildcard (`*`) exports to the end ([0b3f357](https://github.com/ws-io/ws.io-ts-client/commit/0b3f357))

### 🏡 Chore

- Update deps ([8554fa4](https://github.com/ws-io/ws.io-ts-client/commit/8554fa4))

### ❤️ Contributors

- Kiki-kanri

## v0.3.6

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.3.5...v0.3.6)

### 🏡 Chore

- Upgrade deps ([1111a95](https://github.com/ws-io/ws.io-ts-client/commit/1111a95))

### ❤️ Contributors

- Kiki-kanri

## v0.3.5

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.3.4...v0.3.5)

### 🏡 Chore

- Upgrade deps ([545d7f6](https://github.com/ws-io/ws.io-ts-client/commit/545d7f6))

### ❤️ Contributors

- Kiki-kanri

## v0.3.4

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.3.3...v0.3.4)

### 🩹 Fixes

- Correct misplaced `cancelled` getter ([95a5123](https://github.com/ws-io/ws.io-ts-client/commit/95a5123))

### ❤️ Contributors

- Kiki-kanri

## v0.3.3

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.3.2...v0.3.3)

### 🚀 Enhancements

- Add `cancelled` support to runtime; create token on `connect`, trigger on `disconnect`, and await `cancelled` in `runConnection` to prevent deadlocks from unexpected errors ([d4bb9ad](https://github.com/ws-io/ws.io-ts-client/commit/d4bb9ad))

### 🏡 Chore

- Upgrade deps ([b739e96](https://github.com/ws-io/ws.io-ts-client/commit/b739e96))

### ❤️ Contributors

- Kiki-kanri

## v0.3.2

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.3.1...v0.3.2)

### 💅 Refactors

- Move ping-interval timer initialization into `ws.onopen` ([2d9935d](https://github.com/ws-io/ws.io-ts-client/commit/2d9935d))

### 🏡 Chore

- Update deps ([1143ad4](https://github.com/ws-io/ws.io-ts-client/commit/1143ad4))

### ❤️ Contributors

- Kiki-kanri

## v0.3.1

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.3.0...v0.3.1)

### 📖 Documentation

- Update README ([830b32d](https://github.com/ws-io/ws.io-ts-client/commit/830b32d))

### 🏡 Chore

- Mark immutable class properties as readonly ([321f9cc](https://github.com/ws-io/ws.io-ts-client/commit/321f9cc))
- Unify and organize all default timeout durations ([81ad8aa](https://github.com/ws-io/ws.io-ts-client/commit/81ad8aa))

### ❤️ Contributors

- Kiki-kanri

## v0.3.0

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.2.9...v0.3.0)

### 💅 Refactors

- ⚠️  Restructure packet codec definitions ([9226377](https://github.com/ws-io/ws.io-ts-client/commit/9226377))

#### ⚠️ Breaking Changes

- ⚠️  Restructure packet codec definitions ([9226377](https://github.com/ws-io/ws.io-ts-client/commit/9226377))

### ❤️ Contributors

- Kiki-kanri

## v0.2.9

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.2.8...v0.2.9)

### 🚀 Enhancements

- Send periodic 1-byte ping after ready to keep connection alive and close on send failure ([1e23c80](https://github.com/ws-io/ws.io-ts-client/commit/1e23c80))

### 🩹 Fixes

- Correct `isNativeAccelerationEnabled` check and warn output logic in `cbor` and `msgpack` packet codecs ([4856f31](https://github.com/ws-io/ws.io-ts-client/commit/4856f31))

### 💅 Refactors

- Replace `Uint8Array.from` with `new Uint8Array` ([2e74d86](https://github.com/ws-io/ws.io-ts-client/commit/2e74d86))

### ❤️ Contributors

- Kiki-kanri

## v0.2.8

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.2.7...v0.2.8)

### 🩹 Fixes

- Correct callback type parameter when registering events ([f2d20da](https://github.com/ws-io/ws.io-ts-client/commit/f2d20da))

### ❤️ Contributors

- Kiki-kanri

## v0.2.7

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.2.6...v0.2.7)

### 🩹 Fixes

- Correct default config merging logic ([f9492d0](https://github.com/ws-io/ws.io-ts-client/commit/f9492d0))

### ❤️ Contributors

- Kiki-kanri

## v0.2.6

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.2.5...v0.2.6)

### 🩹 Fixes

- Correct default config merging logic ([38ec165](https://github.com/ws-io/ws.io-ts-client/commit/38ec165))

### ❤️ Contributors

- Kiki-kanri

## v0.2.5

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.2.4...v0.2.5)

### 🩹 Fixes

- Ensure events map type is correctly passed into `WsIoClient` ([b1259cb](https://github.com/ws-io/ws.io-ts-client/commit/b1259cb))

### 🏡 Chore

- Rename `msgPack` to `msgpack` ([91ee6a2](https://github.com/ws-io/ws.io-ts-client/commit/91ee6a2))

### ❤️ Contributors

- Kiki-kanri

## v0.2.4

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.2.3...v0.2.4)

### 🩹 Fixes

- Ensure events map type is correctly passed into WsIoClient ([18db27c](https://github.com/ws-io/ws.io-ts-client/commit/18db27c))

### 🏡 Chore

- Update CHANGELOG ([810980b](https://github.com/ws-io/ws.io-ts-client/commit/810980b))

### ❤️ Contributors

- Kiki-kanri

## v0.2.3

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.2.2...v0.2.3)

### 💅 Refactors

- Adjust timing of status check in handle event packet ([d427b8e](https://github.com/ws-io/ws.io-ts-client/commit/d427b8e))

### 🏡 Chore

- Change `??=` to `||=` ([34afd8e](https://github.com/ws-io/ws.io-ts-client/commit/34afd8e))

### ❤️ Contributors

- Kiki-kanri

## v0.2.2

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.2.1...v0.2.2)

### 💅 Refactors

- Replace `WsIoPacket.#new` to `private static new` ([8444a48](https://github.com/ws-io/ws.io-ts-client/commit/8444a48))

### ❤️ Contributors

- Kiki-kanri

## v0.2.1

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.2.0...v0.2.1)

### 🏡 Chore

- Update tsdown entry config ([bccadd4](https://github.com/ws-io/ws.io-ts-client/commit/bccadd4))

### ❤️ Contributors

- Kiki-kanri

## v0.2.0

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/v0.1.0...v0.2.0)

### 🚀 Enhancements

- Add `update-peer-dependencies-meta.ts` ([643c006](https://github.com/ws-io/ws.io-ts-client/commit/643c006))
- Add enum utils ([007a332](https://github.com/ws-io/ws.io-ts-client/commit/007a332))
- Add `WsIoClientConfig` interface ([3528759](https://github.com/ws-io/ws.io-ts-client/commit/3528759))
- Add files and other change ([2012e01](https://github.com/ws-io/ws.io-ts-client/commit/2012e01))
- Add json packet codec ([fc0efb2](https://github.com/ws-io/ws.io-ts-client/commit/fc0efb2))
- Add `sleep` utils ([b8a514f](https://github.com/ws-io/ws.io-ts-client/commit/b8a514f))
- Add `AtomicStatus` class ([f68933e](https://github.com/ws-io/ws.io-ts-client/commit/f68933e))
- Update and unify packet definitions, implement and complete JSON, MessagePack, and CBOR codecs ([b4d9a56](https://github.com/ws-io/ws.io-ts-client/commit/b4d9a56))
- Implement initial runtime, session, and connection establishment with handshake completion ([7fc7693](https://github.com/ws-io/ws.io-ts-client/commit/7fc7693))
- Interrupt reconnection wait sleep immediately when `disconnect` is called ([7760631](https://github.com/ws-io/ws.io-ts-client/commit/7760631))
- Handle disconnect packet ([cb9d45b](https://github.com/ws-io/ws.io-ts-client/commit/cb9d45b))
- Add `AsyncQueue` class ([999f184](https://github.com/ws-io/ws.io-ts-client/commit/999f184))
- Update `WsIoClientRuntime` ([bc6ddd1](https://github.com/ws-io/ws.io-ts-client/commit/bc6ddd1))
- Implement initial emit, buffer, and auto-resend functionality ([f563f52](https://github.com/ws-io/ws.io-ts-client/commit/f563f52))
- Implement initial event registrar and invocation functionality ([7992d85](https://github.com/ws-io/ws.io-ts-client/commit/7992d85))

### 🩹 Fixes

- Resolve alias configuration error in tsdown setup ([656e2e0](https://github.com/ws-io/ws.io-ts-client/commit/656e2e0))
- Add missing -b flag to typecheck command ([cf0c795](https://github.com/ws-io/ws.io-ts-client/commit/cf0c795))
- Remove custom exports configuration from tsdown ([efb18bc](https://github.com/ws-io/ws.io-ts-client/commit/efb18bc))
- Remove tsdown `remove-types-js` plugin ([6922c2f](https://github.com/ws-io/ws.io-ts-client/commit/6922c2f))
- Remove tsdown remove-types-js plugin and custom exports configuration ([735a3a9](https://github.com/ws-io/ws.io-ts-client/commit/735a3a9))
- Ensure tsdown `customExports` returns after deleting keys containing internals ([7324bab](https://github.com/ws-io/ws.io-ts-client/commit/7324bab))
- Correct type checking logic in WsIoPacket.fromInner for inner packet ([52acdb0](https://github.com/ws-io/ws.io-ts-client/commit/52acdb0))

### 💅 Refactors

- **tsconfig:** Separate references so src and tests use different settings ([df472e2](https://github.com/ws-io/ws.io-ts-client/commit/df472e2))
- Rename func parameters in `arr.map` and similar methods to `item` for consistency ([c5768ac](https://github.com/ws-io/ws.io-ts-client/commit/c5768ac))
- Tidy up code ([1a92f2c](https://github.com/ws-io/ws.io-ts-client/commit/1a92f2c))
- Change config `initHandler` data and return type to any ([b067cb9](https://github.com/ws-io/ws.io-ts-client/commit/b067cb9))
- Update `AsyncQueue` ([9c9125d](https://github.com/ws-io/ws.io-ts-client/commit/9c9125d))

### 📖 Documentation

- Update README badges urls ([499bc71](https://github.com/ws-io/ws.io-ts-client/commit/499bc71))
- Replace `%2F` with `/` in badge URLs in README ([4aaf916](https://github.com/ws-io/ws.io-ts-client/commit/4aaf916))
- Update README ([63ba464](https://github.com/ws-io/ws.io-ts-client/commit/63ba464))

### 📦 Build

- ⚠️  Switch builder to tsdown and convert package to pure ESM ([d307be4](https://github.com/ws-io/ws.io-ts-client/commit/d307be4))
- Clean up js files under `dist/types` after tsdown build and update exports config ([2affd31](https://github.com/ws-io/ws.io-ts-client/commit/2affd31))
- Clean up js files under `dist/types` after tsdown build and update exports config ([299e647](https://github.com/ws-io/ws.io-ts-client/commit/299e647))
- Clean up js files under `dist/types` after tsdown build and update exports config ([6fa1d2b](https://github.com/ws-io/ws.io-ts-client/commit/6fa1d2b))
- Update tsdown config to treat all dependencies as external ([f5e4f7a](https://github.com/ws-io/ws.io-ts-client/commit/f5e4f7a))
- Update tsdown customExports to remove entries with keys containing "internals" ([59b1622](https://github.com/ws-io/ws.io-ts-client/commit/59b1622))
- Update tsdown entry ([2e67d6b](https://github.com/ws-io/ws.io-ts-client/commit/2e67d6b))
- Set tsdown external from package.json instead of using wildcard * ([7dc5f28](https://github.com/ws-io/ws.io-ts-client/commit/7dc5f28))
- Update `customExports` rules to enable IDE import hints for package usage ([e4111c0](https://github.com/ws-io/ws.io-ts-client/commit/e4111c0))
- Update `customExports` rules to enable IDE import hints for package usage ([fa88888](https://github.com/ws-io/ws.io-ts-client/commit/fa88888))

### 🏡 Chore

- Format script ([16ca049](https://github.com/ws-io/ws.io-ts-client/commit/16ca049))
- Update file permissions after installing or updating dependencies ([d141f76](https://github.com/ws-io/ws.io-ts-client/commit/d141f76))
- Add `--hideAuthorEmail` flag to bumplog command ([382091b](https://github.com/ws-io/ws.io-ts-client/commit/382091b))
- Add typecheck command to package.json scripts ([2a1f7e0](https://github.com/ws-io/ws.io-ts-client/commit/2a1f7e0))
- Rename `jest.config.js` to `jest.config.mjs` ([76371a1](https://github.com/ws-io/ws.io-ts-client/commit/76371a1))
- Reorder lint, test, and build steps in release command ([b63dcb4](https://github.com/ws-io/ws.io-ts-client/commit/b63dcb4))
- Disable `isolatedDeclarations` in tsconfig ([ed1636f](https://github.com/ws-io/ws.io-ts-client/commit/ed1636f))
- Update `modify-files-permissions.sh` ([89f72e3](https://github.com/ws-io/ws.io-ts-client/commit/89f72e3))
- Add option to `upgrade-dependencies.sh` to clean `node_modules` and `pnpm-lock.yaml` before upgrading ([e542b14](https://github.com/ws-io/ws.io-ts-client/commit/e542b14))
- Upgrade dependencies ([d3ee5a7](https://github.com/ws-io/ws.io-ts-client/commit/d3ee5a7))
- Ensure all scripts change to their own directory before execution ([9be5fbf](https://github.com/ws-io/ws.io-ts-client/commit/9be5fbf))
- Update ignore files ([c81c294](https://github.com/ws-io/ws.io-ts-client/commit/c81c294))
- **scripts:** Ensure all scripts `cd` to their current directory correctly ([5362c3b](https://github.com/ws-io/ws.io-ts-client/commit/5362c3b))
- Set `--max-warnings=0` for `lint` and `lint:fix` ([bffe476](https://github.com/ws-io/ws.io-ts-client/commit/bffe476))
- Set eslint config to enable `lib` mode ([59e03e4](https://github.com/ws-io/ws.io-ts-client/commit/59e03e4))
- Disable `ts/explicit-function-return-type` eslint rule ([5190f6b](https://github.com/ws-io/ws.io-ts-client/commit/5190f6b))
- Lint code ([f8f0974](https://github.com/ws-io/ws.io-ts-client/commit/f8f0974))
- **test:** Migrate from `jest` to `vitest` ([9a9d869](https://github.com/ws-io/ws.io-ts-client/commit/9a9d869))
- Split `tsconfig` and create build-specific config for production builds ([564b6d2](https://github.com/ws-io/ws.io-ts-client/commit/564b6d2))
- **vitest:** Configure coverage to collect files only under `src/` ([e2c7f65](https://github.com/ws-io/ws.io-ts-client/commit/e2c7f65))
- Upgrade dependencies and remove `@types/node` ([32aaf31](https://github.com/ws-io/ws.io-ts-client/commit/32aaf31))
- Wrap all variable expansions in scripts with `${}` ([82c47c9](https://github.com/ws-io/ws.io-ts-client/commit/82c47c9))
- Update dependencies and modify scripts ([374cc56](https://github.com/ws-io/ws.io-ts-client/commit/374cc56))
- ⚠️  Drop support for Node.js 18.12.1, set minimum supported version to 20 ([32c6ad3](https://github.com/ws-io/ws.io-ts-client/commit/32c6ad3))
- Bump tsconfig target to es2023 ([b9185b7](https://github.com/ws-io/ws.io-ts-client/commit/b9185b7))
- Update `.gitignore` ([1465997](https://github.com/ws-io/ws.io-ts-client/commit/1465997))
- **ci:** Configure pnpm cache in workflow ([79e2264](https://github.com/ws-io/ws.io-ts-client/commit/79e2264))
- **ci:** Remove pnpm cache configure in workflow ([abc0801](https://github.com/ws-io/ws.io-ts-client/commit/abc0801))
- ⚠️  Drop support for Node.js 20, set minimum supported version to 22 ([3319820](https://github.com/ws-io/ws.io-ts-client/commit/3319820))
- Upgrade devDependencies ([57244a0](https://github.com/ws-io/ws.io-ts-client/commit/57244a0))
- Set tsdown alias and tsconfig paths ([be49779](https://github.com/ws-io/ws.io-ts-client/commit/be49779))
- Update tsdown config ([fc9e7cb](https://github.com/ws-io/ws.io-ts-client/commit/fc9e7cb))
- Add `tsconfig.base.json` ([f6ba6dd](https://github.com/ws-io/ws.io-ts-client/commit/f6ba6dd))
- Update eslint config ([99cd82e](https://github.com/ws-io/ws.io-ts-client/commit/99cd82e))
- Update tsdown entry ([9cbb6bb](https://github.com/ws-io/ws.io-ts-client/commit/9cbb6bb))
- Disable `isolatedDeclarations` ([85f066e](https://github.com/ws-io/ws.io-ts-client/commit/85f066e))
- Update eslint config ([09d584b](https://github.com/ws-io/ws.io-ts-client/commit/09d584b))
- Update all scripts ([fa5e797](https://github.com/ws-io/ws.io-ts-client/commit/fa5e797))
- Set minimum supported version to 22.12.0 ([76e8cc1](https://github.com/ws-io/ws.io-ts-client/commit/76e8cc1))
- Remove alias config ([e353604](https://github.com/ws-io/ws.io-ts-client/commit/e353604))
- Change `update-peer-dependencies-meta.ts` to non-executable permission file ([62a7690](https://github.com/ws-io/ws.io-ts-client/commit/62a7690))
- Update base tsconfig ([26f4158](https://github.com/ws-io/ws.io-ts-client/commit/26f4158))
- Add `.editorconfig` ([11056ce](https://github.com/ws-io/ws.io-ts-client/commit/11056ce))
- Upgrade devDependencies ([aca04e8](https://github.com/ws-io/ws.io-ts-client/commit/aca04e8))
- Replace `@kikiutils/changelogen` with `changelogen` ([8d1d648](https://github.com/ws-io/ws.io-ts-client/commit/8d1d648))
- Update script ([44312fb](https://github.com/ws-io/ws.io-ts-client/commit/44312fb))
- Update `pnpm.onlyBuiltDependencies` ([9788a78](https://github.com/ws-io/ws.io-ts-client/commit/9788a78))
- Upgrade dependencies ([419b739](https://github.com/ws-io/ws.io-ts-client/commit/419b739))
- Update tsdown config ([59407a9](https://github.com/ws-io/ws.io-ts-client/commit/59407a9))
- Disable tsdown `fixedExtension` config ([9039405](https://github.com/ws-io/ws.io-ts-client/commit/9039405))
- Upgrade deps ([397b08f](https://github.com/ws-io/ws.io-ts-client/commit/397b08f))
- Log warn if cbor-x or msgpackr native acceleration disabled at node env ([c524162](https://github.com/ws-io/ws.io-ts-client/commit/c524162))
- Update eslint config ([e75c3d7](https://github.com/ws-io/ws.io-ts-client/commit/e75c3d7))
- Upgrade deps ([35eeee6](https://github.com/ws-io/ws.io-ts-client/commit/35eeee6))
- Add missing deps ([b7d4087](https://github.com/ws-io/ws.io-ts-client/commit/b7d4087))
- Update some comments ([8e4347d](https://github.com/ws-io/ws.io-ts-client/commit/8e4347d))

### ✅ Tests

- Add pass test unit ([d7b98bd](https://github.com/ws-io/ws.io-ts-client/commit/d7b98bd))
- Change vitest config file to mjs ([5c3bc1f](https://github.com/ws-io/ws.io-ts-client/commit/5c3bc1f))
- Fix vitest config to correctly load tsconfig and aliases ([0522f79](https://github.com/ws-io/ws.io-ts-client/commit/0522f79))

### 🤖 CI

- Add test github workflow config file ([dd421d1](https://github.com/ws-io/ws.io-ts-client/commit/dd421d1))
- Update test workflow ([1519e46](https://github.com/ws-io/ws.io-ts-client/commit/1519e46))
- Update condition for uploading to Codecov in workflow job ([39851ac](https://github.com/ws-io/ws.io-ts-client/commit/39851ac))
- Set `--prod=false` when install dependencies ([93d7945](https://github.com/ws-io/ws.io-ts-client/commit/93d7945))
- Remove `--prod=false` flag when install dependencies ([249def0](https://github.com/ws-io/ws.io-ts-client/commit/249def0))
- Update config file ([cfba23c](https://github.com/ws-io/ws.io-ts-client/commit/cfba23c))

#### ⚠️ Breaking Changes

- ⚠️  Switch builder to tsdown and convert package to pure ESM ([d307be4](https://github.com/ws-io/ws.io-ts-client/commit/d307be4))
- ⚠️  Drop support for Node.js 18.12.1, set minimum supported version to 20 ([32c6ad3](https://github.com/ws-io/ws.io-ts-client/commit/32c6ad3))
- ⚠️  Drop support for Node.js 20, set minimum supported version to 22 ([3319820](https://github.com/ws-io/ws.io-ts-client/commit/3319820))

### ❤️ Contributors

- Kiki-kanri

## v0.1.0

[compare changes](https://github.com/ws-io/ws.io-ts-client/compare/1faa564b...v0.1.0)

### 🏡 Chore

- Upgrade dependencies ([a34f75c](https://github.com/ws-io/ws.io-ts-client/commit/a34f75c))
- Set package metadata ([7ac8434](https://github.com/ws-io/ws.io-ts-client/commit/7ac8434))
- Add empty index file ([206123d](https://github.com/ws-io/ws.io-ts-client/commit/206123d))

### ❤️ Contributors

- Kiki-kanri
