# AGENTS.md — cw (cryptowallet-cli)

Guide for AI agents and contributors working on the **TypeScript v2 rewrite** (`v2-rewrite`). The published CLI on **`master`** is JavaScript; behavioral parity with `master` is the top priority unless the user requests otherwise.

## Project summary

**cw** is an offline cryptocurrency wallet generator CLI: mnemonics, multi-chain addresses, optional vanity prefix/suffix, worker threads, CSV/QR/clipboard.

- npm: `@yerofey/cryptowallet-cli`
- Default chain: `EVM`
- User docs: [README.md](./README.md)

## Documentation map

Read these before large changes:

| Doc | Use when |
|-----|----------|
| [docs/readme.md](./docs/README.md) | Doc index |
| [docs/architecture.md](./docs/ARCHITECTURE.md) | Module layout, data flow |
| [docs/cli.md](./docs/CLI.md) | Flags, commands, threading |
| [docs/chains.md](./docs/CHAINS.md) | Chain JSON, generators |
| [docs/output-styling.md](./docs/OUTPUT-STYLING.md) | Terminal output / chalk / emojis |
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

1. **Parity with `master`** for CLI behavior and terminal styling — see [Output styling](./docs/OUTPUT-STYLING.md) and the [test guide](./tests/README.md).
2. **Minimal diffs** — match existing patterns in neighboring files.
3. **No drive-by refactors** — especially when fixing a single chain or flag.
4. **Chain JSON + generator** — new tickers need both and a test.
5. **Do not commit** unless the user asks.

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
4. Compare to `master` `src/Method.js` (`_wallet`, `_mnemonic`, `_list`)

### Add or restore a chain from master

```bash
git show master:src/chains/TICKER.json > src/chains/TICKER.json
```

Wire generator if not Bitcoin-like/EVM; run address tests with `tests/fixtures/golden-mnemonic.ts`.

### Run checks

```bash
bun run typecheck
bun run lint
bun run test
bun run cli -- -c BTC    # manual smoke
```

## master vs v2 quick reference

| Topic | master | v2 |
|-------|--------|-----|
| Language | JS | TS |
| Output | `Method.js` | `OutputService` + `OutputTemplates` |
| Crypto | `Wallet.js` | `*WalletGenerator.ts` |
| Legacy altcoins | 33 JSON on master | 33 JSON files |
| Vanity UI | Magenta highlight | Ported |
| Empty `cw` | Generates EVM | Generates EVM |
| Test runner | AVA | **bun:test** |
| E2E spawn | `node cli.js` | `bun run src/cli/index.ts` via `tests/helpers/cli-runner.ts` |

## Testing expectations

- Output shape: snapshot tests under `tests/core/services/__snapshots__/`
- E2E: `tests/e2e/*` (spawn via `tests/helpers/cli-runner.ts`)
- Golden addresses: `tests/golden/addresses.test.ts`
- After styling changes: run snapshot tests and spot-check against `master`
- SDK / worker manager suites: `bun run test:all` (see [the test guide](./tests/README.md))

## Security

- Wallet generation is **offline**; do not add network calls to hot paths.
- Never log or commit real user mnemonics in tests; use BIP39 test vectors in `tests/fixtures/golden-mnemonic.ts`.

## When unsure

1. Read `git show master:src/Method.js` (or `Wallet.js`) for the behavior in production.
2. Check the [public compatibility notes](./README.md#upgrading-from-v1) and run the legacy comparison from the [test guide](./tests/README.md).
3. Prefer restoring master behavior over inventing new UX.
