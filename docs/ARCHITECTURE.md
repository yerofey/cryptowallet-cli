# Architecture

## Overview

cw generates wallet addresses offline from mnemonics or random entropy. The CLI and SDK share the generation services. The CLI handles terminal output, CSV export, QR codes, and clipboard copy.

The JavaScript compatibility baseline is `v1.44.0`. Inspect `cli.js` at the repository root or `src/Method.js` and `src/Wallet.js` at that tag when checking legacy behavior.

## Directory layout

```
cw/
├── src/
│   ├── cli/                 # Commander.js entry, commands
│   ├── core/
│   │   ├── chain/           # Chain JSON loading, validation
│   │   ├── services/        # Mnemonic, output formatting
│   │   └── wallet/          # Generation orchestration + per-chain generators
│   ├── chains/              # *.json chain definitions (copied to dist/)
│   ├── sdk/                 # Programmatic API surface
│   ├── workers/             # SDK worker pool and worker entry
│   └── types/               # Shared TypeScript types
├── packages/                # Private workspace scaffolds
├── tests/                   # bun:test: unit, e2e, compatibility, snapshots
├── examples/                # TypeScript usage samples
└── dist/                    # Build output (bin: dist/cli/index.js)
```

## CLI runtime

The CLI entry handles version output directly and dispatches list, donation, and mnemonic-only requests to their command classes. For wallet generation and recovery, `runWallet` resolves the format, reads standard input for `--recover`, and invokes the shared generation service either in the parent or in CLI workers.

```mermaid
flowchart TD
  cli[CLI entry] --> run[runWallet]
  run -->|one thread| service[WalletGenerationService]
  run -->|multiple threads| workers[CLI entry in worker threads]
  workers --> service
  service --> generator[Chain-specific generator]
  generator --> result[WalletResult]
  result --> output[Parent CLI renders or exports the result]
```

The parent takes the first successful worker result and terminates the workers before output. `displayGeneratedWallet` passes the result to `OutputServiceImpl` for rendering or export. See [thread count rules](./CLI.md#threading) and the [terminal output contract](./OUTPUT-STYLING.md).

## Core services

### ChainConfigService

- Discovers tickers in `src/chains/` or `dist/chains/` after a build, and loads and validates JSON on demand.
- Resolves ticker names and aliases, then applies format-specific overrides. See [chain configuration](./CHAINS.md).

### WalletGenerationService

- Validates generation options against chain and generator capabilities.
- Selects a generator from `WalletGeneratorFactory` and runs wallet derivation or a bounded vanity search.

### OutputServiceImpl

- `displayCompleteWalletInfo()` renders wallet fields, vanity highlights, QR codes, and chain footers. The output service also handles clipboard copy and CSV export.

### MnemonicService

- Handles BIP39 and native TON mnemonic generation.

## Wallet generators

`createDefaultWalletGeneratorFactory()` maps tickers to generators. Related chains can share an implementation. For example, the EVM generator handles `EVM`, `ETH`, `ETC`, `BNB`, and `PLS`. Chain configuration and the generator together determine the derivation path and address format. See the [factory registrations](../src/core/wallet/WalletGeneratorFactory.ts) for the full mapping.

## SDK

`CryptoWalletSDK` exposes wallet generation and `ChainConfigSDK` exposes chain metadata. The SDK calls `WalletGenerationService` directly and returns structured data.

With `defaultThreads > 1`, the SDK configures its own `WalletWorkerManager` for vanity search and multi-address requests. Pool workers run the shared generation service through `src/workers/wallet-worker.ts`. Ordinary single-address generation runs in the calling process. See the [SDK guide](../apps/docs/sdk.md) for initialization and cleanup examples.
