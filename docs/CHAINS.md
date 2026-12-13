# Chains

## Chain discovery

Chains are defined as JSON files in `src/chains/{TICKER}.json`. At runtime, `ChainConfigService` loads all `*.json` files; tickers are the filename without extension.

`EVM.json` exists for the default EVM ticker but is **hidden from** `-l` list (same as master skipping empty-title / EVM-only row).

## JSON schema

```json
{
  "title": "Human-readable name",
  "network": "EVM | Bitcoin-like | TRON | …",
  "startsWith": "0x",
  "prefixTest": "[0-9a-fA-F]",
  "apps": ["metamask", "trustwallet"],
  "flags": ["m", "n", "p", "s"],
  "formats": {
    "bech32": {
      "format": "bech32",
      "startsWith": "bc1",
      "prefixTest": "[a-z0-9]",
      "path": "m/84'/0'/0'/0",
      "flags": ["m", "n", "p", "s"]
    }
  },
  "beta": false,
  "tested": true,
  "requiresActivation": false
}
```

### Common flags

| Flag | Meaning |
|------|---------|
| `m` | Mnemonic supported |
| `n` | Multiple addresses (`-n`) |
| `p` | Prefix vanity |
| `s` | Suffix vanity |

## Supported tickers

ADA, BCH, BLK, BNB, BTC, BTG, DASH, DCR, DGB, DOGE, ETC, ETH, EVM, LTC, MONA, NBT, NMC, ONE, PLS, PPC, QTUM, RDD, SOL, SUI, TON, TRON, TRX, VIA, VTC, XLM, XRP, XTZ, ZEC.

`TRON` and `TRX` select the same network. Some legacy generators accept random generation only, including XTZ. Format-level flags can override a ticker's default capabilities.

## Generator mapping

See [Architecture](./ARCHITECTURE.md#wallet-generators). The factory registers more tickers than currently have JSON files; **only chains with JSON are user-selectable**.

## Adding a chain

1. Add `src/chains/NEWTICKER.json` following the schema.
2. Implement or reuse a generator in `src/core/wallet/generators/`.
3. Register in `createDefaultWalletGeneratorFactory()` in `WalletGeneratorFactory.ts`.
4. Add tests under `tests/core/wallet/generators/`.
5. Update the supported ticker list and include a fixture or random-generation smoke test.

## TON formats

TON supports multiple contract versions (`w5`, `v2r1`, …) in `TON.json` `formats` — mirror master `Wallet.js` branches in `TONWalletGenerator.ts`.

## BNB formats

`EVMWalletGenerator` derives BEP2 keys offline and encodes the addresses as Bech32. BEP20 and ERC20 use EVM derivation. See the [BNB config](../src/chains/BNB.json) for the formats and defaults.
