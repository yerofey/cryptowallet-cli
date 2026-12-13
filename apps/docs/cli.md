---
layout: default
title: CLI reference
nav_order: 4
description: Options for generating wallets and mnemonics, searching for vanity addresses, and exporting CSV.
permalink: /cli/
---

# CLI reference

These flags describe v2. [Set up the v2 `cw` command]({{ '/migration/' | relative_url }}#try-the-typescript-v2-preview) before running the examples.

| Flag | Behavior |
| --- | --- |
| No flags | Generate one EVM wallet. |
| `-h, --help` | Show usage. |
| `-v, --version` | Show the package version. |
| `-l, --list` | List supported tickers in legacy order. The list omits the default `EVM` alias. |
| `-c, --chain <ticker>` | Select a ticker or supported alias, case-insensitively. |
| `-m, --mnemonic [value]` | Generate a mnemonic, or derive a wallet from a supplied phrase. |
| `--recover` | Recover a wallet from a mnemonic read from standard input. |
| `-C, --copy` | Copy the mnemonic to the system clipboard. |
| `-f, --format <format>` | Choose an address format such as BTC `bech32` or TON `w5`. |
| `-n, --number <number>` | Request addresses from a format that supports multiple addresses. |
| `-p, --prefix <prefix>` / `-P, --prefix-sensitive <prefix>` | Require an address prefix. `-P` matches case. |
| `-s, --suffix <suffix>` / `-S, --suffix-sensitive <suffix>` | Require an address suffix. `-S` matches case. |
| `-t, --threads <threads>` | Choose the worker count. |
| `-q, --qr` | Render an address QR code with the default count or `-n 1`. |
| `-g, --geek` | Include additional derivation details when available. |
| `-D, --csv [file]` | Write CSV to the default or supplied filename. |
| `-o, --output csv` and `-F, --filename <file>` | Select CSV and optionally name the output file. |
| `--donate` | Show the project's public donation options. |

## Generate wallets and mnemonics

```sh
cw -c BTC -f taproot
cw -c BTC -f bech32 -n 3
cw -m 24
cw -m -c TON
```

Standard BIP39 mnemonic mode accepts 12, 15, 18, 21, or 24 words and defaults to 12. In mnemonic-only mode, `cw -m -c TON` defaults to a 24-word native TON phrase and accepts an explicit length of 12 or 24. Generating a TON wallet with no supplied phrase uses a 12-word native TON mnemonic.

For an existing phrase, use `--recover` and the original derivation settings. See [Recover a wallet]({{ '/recover/' | relative_url }}).

## Search for a vanity address

```sh
cw -p aa
cw -c BTC -f bech32 -s q -t 1
```

Prefixes and suffixes must use the selected format's address alphabet. See [Chains and formats]({{ '/chains/' | relative_url }}) for supported combinations. Vanity searches have a finite attempt budget. With a supplied mnemonic, cw checks the addresses derived from that phrase once.

The default worker count is half the logical CPUs, rounded down to a minimum of one. `-t 0` leaves one logical CPU free when possible.

## Export CSV

```sh
cw -c BTC -D
cw -c BTC -n 3 -D addresses
```

`-D` writes `cw-output.csv` by default. For a custom name, supply a basename such as `addresses` to write `addresses.csv`. The CLI takes the portion before the first dot and appends `.csv`.

CSV uses `index,address,privateKey` and can contain plaintext private keys. The mnemonic and account extended private key appear separately in terminal output when available. On POSIX systems, cw creates the file with mode `0600`, subject to the process umask. An existing destination must be a writable regular file. A failed export exits with status `1`.
