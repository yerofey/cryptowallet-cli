# Architecture

## Overview

cw generates cryptocurrency wallet addresses offline from BIP39 mnemonics (or random entropy), with optional vanity prefix/suffix search, multi-address HD derivation, CSV export, QR codes, and clipboard copy.

The v2 codebase splits concerns that lived in four large JavaScript files on `master`:

| master (`src/`) | v2 (`src/`) |
|-----------------|-------------|
| `cli.js` | `src/cli/index.ts`, `src/cli/options.ts` |
| `Method.js` | `src/cli/commands/*.ts`, `src/core/services/OutputService.ts` |
| `CW.js` + `Chain.js` | `src/core/chain/ChainConfigService.ts` |
| `Wallet.js` | `src/core/wallet/*`, `src/core/wallet/generators/*` |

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
│   ├── workers/             # worker_threads vanity search
│   └── types/               # Shared TypeScript types
├── packages/
│   ├── core/                # Future extracted core (stubs re-export)
│   ├── cli/                 # Future extracted CLI package
│   └── sdk/                 # Future extracted SDK package
├── tests/                   # bun:test: unit, e2e, compatibility, snapshots
├── examples/                # TypeScript usage samples
└── dist/                    # Build output (bin: dist/cli/index.js)
```

## Runtime data flow

```mermaid
flowchart TD
  A[cli/index.ts] --> B[parseCliOptions]
  B --> C{Command}
  C -->|default| D[GenerateWalletCommand]
  C -->|"-l"| E[ListChainsCommand]
  C -->|"-m"| F[MnemonicCommand]
  C -->|"--donate"| G[DonateCommand]
  C -->|"-v"| H[VersionCommand]
  D --> I[WalletGenerationService]
  I --> J[WalletGeneratorFactory]
  J --> K[BaseWalletGenerator subclasses]
  I --> L[ChainConfigService]
  D --> M[Parent output service]
  M --> N[stdout / CSV / clipboard]
  A --> O{CLI workers requested?}
  O -->|yes| Q[Worker runs CLI generation]
  Q --> D
  S[SDK] --> P[WalletWorkerManager]
  P --> I
```

## Core services

### ChainConfigService

- Discovers chains from `src/chains/*.json` (or `dist/chains` after build).
- Resolves tickers case-insensitively (`btc` → `BTC`).
- Exposes format lists, flags (`m`, `n`, `p`, `s`), and validation regex from JSON.

### WalletGenerationService

- Validates options against chain capabilities.
- Delegates crypto to a chain-specific generator from the factory.
- Handles vanity loops (single-threaded path); workers handle parallel vanity on CLI.

### OutputServiceImpl

- Single place for **terminal styling** (chalk, emojis, QR, footers).
- `displayCompleteWalletInfo()` is the main wallet print path used by `GenerateWalletCommand`.
- See [Output styling](./OUTPUT-STYLING.md) for the contract aligned with `master`.

### MnemonicService

- BIP39 generation (12/15/18/21/24) and TON-specific rules (12/24 via `@ton/crypto`).

## Wallet generators

`createDefaultWalletGeneratorFactory()` registers generators dynamically:

| Generator | Chains (examples) |
|-----------|-------------------|
| `BitcoinWalletGenerator` | BTC |
| `CoinkeyWalletGenerator` | Legacy Bitcoin-family tickers, including BCH, BTG, DASH, ZEC |
| `HarmonyWalletGenerator` | ONE |
| `EVMWalletGenerator` | EVM, ETH, ETC, BNB, PLS |
| `LitecoinWalletGenerator` | LTC |
| `DogecoinWalletGenerator` | DOGE |
| `SolanaWalletGenerator` | SOL |
| `TONWalletGenerator` | TON |
| `CardanoWalletGenerator` | ADA |
| `XRPWalletGenerator` | XRP |
| `StellarWalletGenerator` | XLM |
| `TronWalletGenerator` | TRON, TRX |
| `SuiWalletGenerator` | SUI |
| `TezosWalletGenerator` | XTZ |

On `master`, most logic lived in one `Wallet.js` `switch`/network branch. v2 maps **one class per family**, with chain JSON driving paths and formats.

## Worker threads

Mirrors `master` `cli.js`:

- Vanity generation (`-p`, `-s`, `-P`, `-S`) or explicit `-t` spawns workers.
- The parent chooses the result, stops sibling workers, and handles terminal output, CSV, and clipboard.
- Thread count: default half of CPUs; `-t 0` uses all minus one; cap logic matches original intent.

## SDK

`src/sdk/CryptoWalletSDK.ts` and `ChainConfigSDK.ts` expose generation and chain metadata for programmatic use without going through Commander.

## Monorepo status

`packages/core`, `packages/cli`, and `packages/sdk` are scaffolded; the **active implementation** still lives under root `src/` and builds to `dist/`. The workspace scaffolds are private.
