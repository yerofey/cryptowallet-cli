# CLI reference

[Set up the v2 `cw` command from a checkout](../apps/docs/migration.md#try-the-typescript-v2-preview) before running these examples.

| Flag | Behavior |
| --- | --- |
| No flags | Generate one EVM wallet |
| `-h, --help` | Show usage |
| `-v, --version` | Show the package version |
| `-l, --list` | List supported tickers in legacy order. This omits the default `EVM` alias. |
| `-c, --chain <ticker>` | Select a ticker or supported alias, case-insensitively |
| `-m, --mnemonic [value]` | Generate a mnemonic, or derive a wallet from a supplied phrase |
| `--recover` | Recover a wallet from a mnemonic read from standard input |
| `-C, --copy` | Copy the mnemonic to the system clipboard |
| `-f, --format <format>` | Choose an address format such as BTC `bech32` or TON `w5` |
| `-n, --number <number>` | Request addresses from a format that supports multiple addresses |
| `-p, --prefix <prefix>` / `-P, --prefix-sensitive <prefix>` | Require an address prefix |
| `-s, --suffix <suffix>` / `-S, --suffix-sensitive <suffix>` | Require an address suffix |
| `-t, --threads <threads>` | Choose the worker count |
| `-q, --qr` | Render an address QR code with the default count or `-n 1` |
| `-g, --geek` | Include additional derivation details when available |
| `-D, --csv [file]` | Write CSV to the default or supplied filename |
| `-o, --output csv` and `-F, --filename <file>` | Select CSV and an optional output filename |
| `--donate` | Show the project's public donation options |

Standard BIP39 mnemonic mode accepts 12, 15, 18, 21, or 24 words. In mnemonic-only mode, `cw -m -c TON` uses a 24-word native TON phrase by default and accepts an explicit length of 12 or 24. Generating a TON wallet with no supplied phrase uses the generator's 12-word default.

## Recover an existing wallet

Pipe one mnemonic from a trusted source to `--recover`. For example, this uses a public BIP39 test fixture.

```sh
printf '%s\n' 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about' |
  cw --recover -c BTC -f bech32
```

Select the original chain and address format. With no `-f`, cw uses the chain's default format. For formats that support multiple addresses, use `-n` to derive enough addresses to include the original index. Use a native TON mnemonic when recovering a TON wallet. `--recover` exits with a failure status if the phrase is missing or invalid, the chain or requested format is unknown, or the selected format cannot recover from a mnemonic.

Standard input keeps the phrase out of the cw command arguments. Use a private terminal because successful recovery displays wallet secrets. `--recover` requires a pipe or redirected input.

## Threading

Vanity generation defaults to half the logical CPUs, with at least one worker. An explicit `-t 0` leaves one logical CPU free when possible. The parent CLI renders or exports the chosen wallet after workers complete. The SDK has a separate worker pool.

## CSV

`cw -D` writes `cw-output.csv`. A custom filename follows legacy normalization. The header is `index,address,privateKey`. The file can contain plaintext address private keys. On POSIX systems, cw uses creation mode `0600` for owner read and write access, subject to the process umask. An existing destination must be a writable regular file. The mnemonic and account extended private key are separate from the file. A failed export exits with status `1`.

[More usage examples](../README.md#usage) · [Output styling](./OUTPUT-STYLING.md)
