# cw (prev. cryptowallet-cli) [![GitHub stars](https://img.shields.io/github/stars/yerofey/cryptowallet-cli.svg?style=social&label=Star&maxAge=2592000)](https://GitHub.com/yerofey/cryptowallet-cli/stargazers/)

[![NPM package yearly downloads](https://badgen.net/npm/dt/@yerofey/cryptowallet-cli)](https://npmjs.com/@yerofey/cryptowallet-cli)
[![Minimum Node.js version](https://badgen.net/npm/node/@yerofey/cryptowallet-cli)](https://npmjs.com/@yerofey/cryptowallet-cli)
[![NPM package version](https://badgen.net/npm/v/@yerofey/cryptowallet-cli)](https://npmjs.com/package/@yerofey/cryptowallet-cli)

> cw: crypto wallet generator CLI tool

## Features

- [x] Generate brand new crypto wallet address (offline)
- [x] Generate wallet address with prefix (string at the start): [`-p`] (case-insensitive) or [`-P`] (case-sensitive)
- [x] Generate wallet address with suffix (string at the end): [`-s`] (case-insensitive) or [`-S`] (case-sensitive)
- [x] Generate wallet with different formats (for Bitcoin: `legacy`, `segwit`, `bech32`, `taproot`; for BNB: `bep2`, `bep20`, `erc20`; for TON: `w5` and all previous ones): [`-f`]
- [x] Generate wallet from your desired mnemonic string: [`-m`]
- [x] Generate mnemonic string: [`-m`] or [`-m 12`] or [`-m 15`] or [`-m 18`] or [`-m 21`] or [`-m 24`]
- [x] Use multiple threads (cores) for faster generation [`-t`]
- [x] Generate a lot of wallets at once: [`-n`]
- [x] Save result into a CSV file: [`--csv`]
- [x] Copy the generated mnemonic to the clipboard: [`-C` or `--copy`]
- [x] Display QR code with the generated wallet address: [`-q` or `--qr`]
- [x] Display some additional "geeky" info: [`-g`]

*check the Options section for all supported commands*

## Install

The npm `latest` tag currently installs the legacy JavaScript CLI.

```bash
npm install -g @yerofey/cryptowallet-cli
cw --version
cw --list
```

### v2 preview

Install the TypeScript v2 alpha globally from npm’s `next` tag using either npm or Bun.

With npm

```bash
npm install -g @yerofey/cryptowallet-cli@next
```

With Bun

```bash
bun add -g @yerofey/cryptowallet-cli@next
```

Run `cw --version` to confirm that a `2.0.0` preview is installed. See the [v2 migration guide](./apps/docs/migration.md#try-the-typescript-v2-preview) for requirements and compatibility notes.

## Upgrading from v1

Check the installed version with `cw --version`. To stay on v1, run `npm install -g @yerofey/cryptowallet-cli@1.44.0`.

- To recover an existing wallet, use [`--recover` with standard input](./docs/CLI.md#recover-an-existing-wallet) to derive the address at the original index for your chain and format. TON uses a native TON mnemonic. Some legacy chains generate wallets from random entropy.
- Scripts receive a nonzero exit status for invalid address counts, worker failures, and failed CSV exports. Vanity searches have a finite attempt budget. A search with a supplied mnemonic checks the resulting wallet once.
- BNB BEP2 and PulseChain indexed generation use an inclusive final index. `-n 2` derives indexes 0 through 2 for those modes.

See the [CLI reference](./docs/CLI.md) for CSV fields, flags, and output behavior.

## Usage

Examples using `FIXTURE` use a public BIP39 test vector. Generate a fresh mnemonic for actual use.

```bash
FIXTURE='abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'

# generate random EVM-compatible wallet (for Ethereum, Base, and any L1/L2/L3 EVM-compatible chain, etc.)
$ cw

# generate random wallet and copy the mnemonic to the clipboard
$ cw -C

# generate random BTC wallet (default format: bech32 - "bc1q...")
$ cw -c btc

# generate a random 12-word BIP39 mnemonic
$ cw -m

# generate random mnemonic string of a specific length (12, 15, 18, 21 or 24 words)
$ cw -m 12
$ cw -m 15
$ cw -m 18
$ cw -m 21
$ cw -m 24

# generate a wallet from a given mnemonic string
$ cw -m "$FIXTURE"

# derive 10 BTC addresses from one generated mnemonic
$ cw -c BTC -n 10

# generate random ERC-like wallet with desired prefix
$ cw -p aaa

# generate random BTC wallet with desired prefix (case-insensitive)
$ cw -c BTC -p ABC

# generate random BTC wallet with desired prefix (case-sensitive)
$ cw -c BTC -P abc

# generate random BTC wallet with desired suffix (case-insensitive)
$ cw -c BTC -s ABC

# generate random BTC wallet with desired suffix (case-sensitive)
$ cw -c BTC -S abc

# generate BTC legacy wallet ("1...")
$ cw -c BTC -f legacy

# generate BTC segwit wallet ("3...")
$ cw -c BTC -f segwit

# generate BTC bech32 wallet from mnemonic string
$ cw -c BTC -f bech32 -m "$FIXTURE"

# generate N of BTC bech32 wallets from mnemonic string
$ cw -c BTC -f bech32 -n 10 -m "$FIXTURE"

# generate BTC Taproot wallet ("bc1p...")
$ cw -c BTC -f taproot

# generate ERC-like wallet from mnemonic string
$ cw -m "$FIXTURE"

# generate BNB (BEP2) wallet from mnemonic string
$ cw -c BNB -f BEP2 -m "$FIXTURE"

# generate BNB (BEP20) wallet from mnemonic string
$ cw -c BNB -f BEP20 -m "$FIXTURE"

# generate wallet and save the output into CSV file ("cw-output.csv" by default)
$ cw -c btc --csv

# generate few wallets and save the output into CSV file with custom name "new.csv"
$ cw -c btc -n 10 -D new

# list all supported blockchains
$ cw -l
```

## Blockchains & tickers supported

- `EVM` (Ethereum, Base, or any EVM L1/L2/L3, etc.) **default**
- `BTC` (Bitcoin) [legacy, segwit, bech32, taproot]
- `ETH` (Ethereum)
- `XRP` (Ripple) **Beta**
- `BNB` (BNB) [BEP2, BEP20, ERC20]
- `SOL` (Solana)
- `ADA` (Cardano)
- `DOGE` (Dogecoin) [legacy, segwit, bech32]
- `TRON` and `TRX` (Tron)
- `XLM` (Stellar)
- `SUI` (Sui)
- `TON` (The Open Network) [W5, V2-V5, simple]
- `LTC` (Litecoin) [legacy, segwit, bech32]
- `BCH` (Bitcoin Cash)
- `ETC` (Ethereum Classic)
- `XTZ` (Tezos)
- `DASH` (Dash)
- `ZEC` (Zcash)
- `BTG` (Bitcoin Gold)

Additional legacy tickers include `BLK`, `DCR`, `DGB`, `MONA`, `NBT`, `NMC`, `ONE`, `PLS`, `PPC`, `QTUM`, `RDD`, `VIA`, and `VTC`. Run `cw -l` for the catalog. EVM networks share the same address format.

## Options

- `-c` or `--chain`: Specify the chain/coin ticker to generate a wallet for
- `-C` or `--copy`: Copy the generated mnemonic to the clipboard
- `-D` or `--csv`: Save output into CSV file with custom or default name ("`cw-output.csv`") - this is a shorthand for `-o csv -F filename`
- `-f` or `--format`: Specify the blockchain wallet format (for BTC: legacy, segwit, bech32)
- `-g` or `--geek`: Display some additional "geeky" info
- `-l` or `--list`: List all supported blockchains
- `-m` or `--mnemonic [value]`: If used without a value or with `12`, `15`, `18`, `21`, or `24`, it generates a mnemonic string of that length. If a mnemonic string is provided, it generates a wallet from the given mnemonic. For example:
  - `$ cw -m`: Generates a default 12-word mnemonic string.
  - `$ cw -m 12`: Generates a 12-word mnemonic string.
  - `$ cw -m 15`: Generates a 15-word mnemonic string.
  - `$ cw -m 18`: Generates an 18-word mnemonic string.
  - `$ cw -m 21`: Generates a 21-word mnemonic string.
  - `$ cw -m 24`: Generates a 24-word mnemonic string.
  - `$ cw -m "your mnemonic phrase here"`: Generates a wallet from the provided mnemonic string.
- `-n` or `--number`: Specify the number of derived addresses for formats that support multiple addresses
- `-p` or `--prefix`: Specify desired prefix for the wallet address (**case-insensitive**)
- `-P` or `--prefix-sensitive`: Specify desired prefix of the wallet address (**case-sensitive**)
- `-s` or `--suffix`: Specify desired suffix for the wallet address (**case-insensitive**)
- `-S` or `--suffix-sensitive`: Specify desired suffix for the wallet address (**case-sensitive**)
- `-t` or `--threads`: Use multiple threads (cores) for faster generation (vanity default: half of logical CPUs), or pass `0` to leave one logical CPU free when possible
- `-q` or `--qr`: Display QR code with the generated wallet address (available with the default count or `-n 1`)
- `-v` or `--version`: Display current version of `cw` tool

**CSV output options**

- `-F` or `--filename`: Specify a filename (without extension) to output the data (works only with `-o` argument)
- `-o` or `--output`: Specify a file format (currently only `csv` supported) to output the generated data

CSV output uses `index,address,privateKey`. Address private keys in the file are plaintext. The CLI prints the mnemonic separately.

## Adding More Chains

We're always looking to support more blockchains! If you'd like to add support for a new chain, please follow these steps:

1. **Create a Chain JSON File**: Create a new `.json` file in the `src/chains` directory. The name of the file should be the ticker symbol of the blockchain (e.g., `SOL.json` for Solana).

2. **Define the Chain Properties**: Fill the JSON file with the necessary properties of the blockchain. Here's the structure you should follow:

```json
{
    "title": "Readable Title of Blockchain",
    "network": "Network Type (EVM, Bitcoin-like, etc.)",
    "startsWith": "Starting Characters of Wallet Address",
    "prefixTest": "Regex Pattern to Test Valid Characters in Prefix",
    "apps": ["Array", "of", "Supported", "Wallet", "Apps"],
    "flags": ["Array", "of", "Supported", "Features", "like", "m", "n", "p", "s"]
}
```

3. **Add Formats (if applicable)**: If the blockchain supports multiple wallet formats (like Bitcoin with Legacy, SegWit, Bech32), you can define them under the `formats` key:

```json
"formats": {
    "formatName": {
    "format": "formatName",
    "startsWith": "Starting Characters of Wallet Address",
    "prefixTest": "Regex Pattern to Test Valid Characters in Prefix",
    "rareSymbols": "Regex Pattern for Rarely Used Symbols",
    "path": "Derivation Path (if applicable)",
    "purpose": "BIP Purpose (if applicable)",
    "apps": ["Array", "of", "Supported", "Wallet", "Apps"],
    "flags": ["Array", "of", "Supported", "Features", "like", "m", "n", "p", "s"]
    }
    // ... other formats
}
```

4. Reuse or implement a wallet generator, register it in the factory, and add fixture-based tests. See [Chains](./docs/CHAINS.md) for implementation details.

## Documentation

Technical documentation lives in [`docs/`](./docs/). AI contributors should start with [AGENTS.md](./AGENTS.md).

- **[Public docs website](./docs/WEBSITE.md)** — preview the user guides, search, and chain catalog
- **[Documentation index](./docs/README.md)** — all guides
- **[Architecture](./docs/ARCHITECTURE.md)** — modules and data flow
- **[CLI reference](./docs/CLI.md)** — flags and commands
- **[Output styling](./docs/OUTPUT-STYLING.md)** — terminal format contract
- **[TypeScript setup](./docs/typescript-setup.md)** — build and test workflow

## Contributing

Contributions are welcome! If you would like to contribute to this project, please follow these guidelines:

1. Fork the repository and create a new branch.
2. Make your changes and ensure that the code is properly formatted.
3. Write tests to cover any new functionality.
4. Submit a pull request with a clear description of your changes.

By contributing to this project, you agree to abide by the [Code of Conduct](./CODE_OF_CONDUCT.md).

Thank you for your interest in contributing!

## Support the Project

Run `cw --donate` or see the [donation guide](./.github/DONATIONS.md).

## Author

[Yerofey S.](https://github.com/yerofey)

## License

[MIT](https://github.com/yerofey/cryptowallet-cli/blob/master/LICENSE)
