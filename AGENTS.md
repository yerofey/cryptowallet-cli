# AGENTS.md — cw (cryptowallet-cli)

Guide for AI agents and contributors working on the **TypeScript v2 CLI** on `master`. The `v1.44.0` tag is the JavaScript compatibility baseline.

## Project summary

**cw** is an offline cryptocurrency wallet generator CLI: mnemonics, multi-chain addresses, optional vanity prefix/suffix, worker threads, CSV/QR/clipboard.

- npm: `@yerofey/cryptowallet-cli`
- Default chain: `EVM`
- User docs: [README.md](./README.md)

## Documentation map

Read these before large changes:

| Doc | Use when |
|-----|----------|
| [docs/README.md](./docs/README.md) | Doc index |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | Module layout, data flow |
| [docs/CLI.md](./docs/CLI.md) | Flags, commands, threading |
| [docs/CHAINS.md](./docs/CHAINS.md) | Chain JSON, generators |
| [docs/OUTPUT-STYLING.md](./docs/OUTPUT-STYLING.md) | Terminal output / chalk / emojis |
| [docs/typescript-setup.md](./docs/typescript-setup.md) | Build, test, dev commands |
| [Upgrading from v1](./README.md#upgrading-from-v1) | Public compatibility notes |

## Repository layout (where to edit)

```
src/cli/              → Commander entry, commands
src/core/chain/       → Chain JSON loading
src/core/wallet/      → Generation + generators/*
src/core/services/    → OutputService, MnemonicService, OutputTemplates
src/chains/*.json     → Per-ticker config
src/workers/          → Vanity worker pool (SDK/programmatic; CLI uses src/cli/index.ts workers)
tests/                → bun:test (snapshots for output shape)
```

Do not treat `packages/*` as the sole source of truth until extraction is finished; **root `src/` is canonical**.

## Golden rules

1. **Parity with `v1.44.0`** for CLI behavior and terminal styling, with the documented v2 changes and any changes the user requests. See [Upgrading from v1](./README.md#upgrading-from-v1), [Output styling](./docs/OUTPUT-STYLING.md), and the [test guide](./tests/README.md).
2. **Minimal diffs** — match existing patterns in neighboring files.
3. **No drive-by refactors** — especially when fixing a single chain or flag.
4. **Chain JSON + generator** — new tickers need both and a test.
5. **Do not commit** unless the user asks.
6. **Use scoped Conventional Commit subjects by default.** Use `type(scope): summary` with a scope for the affected area and a concise imperative summary, such as `docs(readme): document global v2 installation`. When asked for a subject for staged changes, base it on `git diff --cached` and return only the subject.

## Common tasks

### Fix wallet output for a chain

1. Chain config: `src/chains/{TICKER}.json`
2. Generator: `src/core/wallet/generators/*`
3. Registration: `createDefaultWalletGeneratorFactory()` in `WalletGeneratorFactory.ts`
4. Test: `tests/core/wallet/generators/`
5. Golden vector: `tests/fixtures/expected-addresses.json` + `tests/golden/addresses.test.ts`

### Fix CLI display / colors

1. `src/core/services/OutputTemplates.ts` — colors and emoji strings
2. `src/core/services/OutputService.ts` — print order, QR, CSV
3. Update snapshots: `bun test tests/core/services/OutputService.snapshot.test.ts -u` only after intentional styling changes
4. Compare to `v1.44.0:src/Method.js` (`_wallet`, `_mnemonic`, `_list`)

### Add or restore a chain from v1

```bash
git show v1.44.0:src/chains/TICKER.json > src/chains/TICKER.json
```

Wire generator if not Bitcoin-like/EVM; run address tests with `tests/fixtures/golden-mnemonic.ts`.

### Run checks

```bash
bun run typecheck
bun run lint
bun run test
bun run cli --version
```

## v1 and v2 quick reference

| Topic | `v1.44.0` | v2 |
|-------|--------|-----|
| Language | JS | TS |
| Output | `Method.js` | `OutputService` + `OutputTemplates` |
| Crypto | `Wallet.js` | `*WalletGenerator.ts` |
| Chain configs | 33 JSON files | 33 JSON files |
| Vanity UI | Magenta highlight | Ported |
| Empty `cw` | Generates EVM | Generates EVM |
| Test runner | AVA | **bun:test** |
| E2E spawn | `node cli.js` | `bun run src/cli/index.ts` via `tests/helpers/cli-runner.ts` |

## Testing expectations

- Output shape: snapshot tests under `tests/core/services/__snapshots__/`
- E2E: `tests/e2e/*` (spawn via `tests/helpers/cli-runner.ts`)
- Golden addresses: `tests/golden/addresses.test.ts`
- After styling changes, run snapshot tests and spot-check against `v1.44.0`.
- Run `bun run test:all` for the full suite and `bun run verify-build` for the packed CLI and SDK. See [the test guide](./tests/README.md) for targeted suites and v1 comparisons.

## Security

- Wallet generation is **offline**; do not add network calls to hot paths.
- Use public BIP39 test vectors from `tests/fixtures/golden-mnemonic.ts` in tests and wallet smoke checks. Keep live mnemonics and private keys out of logs, transcripts, and commits.

## When unsure

1. Use `git show v1.44.0:src/Method.js` or `git show v1.44.0:src/Wallet.js` to inspect the legacy behavior.
2. Check the [public compatibility notes](./README.md#upgrading-from-v1) and run the legacy comparison from the [test guide](./tests/README.md).
