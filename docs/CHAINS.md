# Chains

## Chain discovery

Each `src/chains/{TICKER}.json` filename defines a ticker. `ChainConfigService` discovers those filenames and loads and validates each config on demand. The CLI accepts tickers and aliases case-insensitively, such as `bitcoin` for `BTC` and `bsc` for `BNB`.

`EVM` is the default ticker, and `cw -l` omits it. See the [generated catalog](../apps/docs/chains.md) for the current tickers, formats, aliases, and capabilities. `TRON` and `TRX` select the same network.

## Chain configuration

This abbreviated [Bitcoin config](../src/chains/BTC.json) shows the default Bech32 format.

```json
{
  "title": "Bitcoin",
  "defaultFormat": "bech32",
  "formats": {
    "bech32": {
      "format": "bech32",
      "startsWith": "bc1q",
      "prefixTest": "[0-9a-z]",
      "path": "m/84'/0",
      "purpose": 84,
      "flags": ["f", "g", "m", "n", "p", "s"]
    }
  }
}
```

Every config requires `title`. A config with no named formats also requires `startsWith`, `prefixTest`, and `flags` at the top level. Each named format requires `format` and `startsWith`. If specified, `defaultFormat` must match a key in `formats`. Otherwise the first format is the default. Format-specific settings override the base config, and a format's `flags` replaces the base list.

### Common capability flags

| Flag | Meaning |
|------|---------|
| `m` | Wallet generation and recovery from a mnemonic |
| `n` | Multiple addresses (`-n`) |
| `p` | Prefix vanity |
| `s` | Suffix vanity |

Some legacy chains, including `XTZ`, generate keys from random entropy. Their configs omit `m`.

## Adding a chain

1. Add a config in `src/chains/` and update `SUPPORTED_CHAINS` in [`src/types/chain.ts`](../src/types/chain.ts).
2. Reuse or implement a generator in `src/core/wallet/generators/` and register it in `createDefaultWalletGeneratorFactory()`. See [Architecture](./ARCHITECTURE.md#wallet-generators).
3. Cover the generator with tests and add a deterministic fixture or a random-generation check under [`tests/golden/`](../tests/golden/).
4. Regenerate the public catalog with `bun run scripts/generate-website-chains.ts`.

## TON formats

TON uses native TON mnemonics and supports several wallet contract versions. `W5` is the default and selects the same contract as `V5R1`. See the [TON config](../src/chains/TON.json).

## BNB formats

`EVMWalletGenerator` derives BEP2 keys offline and encodes the addresses as Bech32. BEP20 and ERC20 use EVM derivation. See the [BNB config](../src/chains/BNB.json) for the formats and defaults.
