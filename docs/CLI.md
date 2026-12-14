# CLI reference

These examples use the [installed v2 `cw` command](../apps/docs/migration.md#try-the-typescript-v2-preview). To run from source, see [TypeScript setup](./typescript-setup.md).

| Flag | Behavior |
| --- | --- |
| No flags | Generate one EVM wallet |
| `-h, --help` | Show usage |
| `-v, --version` | Show the package version |
| `-l, --list` | List supported tickers in legacy order, excluding the default `EVM` ticker |
| `-c, --chain <ticker>` | Select a ticker or supported alias, case-insensitively |
| `-m, --mnemonic [value]` | Generate a mnemonic, or derive a wallet from a supplied phrase |
| `--recover` | Recover a wallet from a mnemonic read from standard input |
| `-C, --copy` | Copy the mnemonic to the system clipboard when available in text output, including mnemonic-only mode |
| `-f, --format <format>` | Choose an address format such as BTC `bech32` or TON `w5`, case-insensitively |
| `-n, --number <number>` | Request addresses from a format that supports multiple addresses |
| `-p, --prefix <prefix>` / `-P, --prefix-sensitive <prefix>` | Match a vanity prefix after the fixed address start. `-P` matches case. |
| `-s, --suffix <suffix>` / `-S, --suffix-sensitive <suffix>` | Match a vanity suffix. `-S` matches case. |
| `-t, --threads <threads>` | Choose the worker count |
| `-q, --qr` | Render the first address as a QR code in text output with the default count or `-n 1` |
| `-g, --geek` | Include additional derivation details when available |
| `-D, --csv [file]` | Write CSV to the default or supplied filename |
| `-o, --output csv` and `-F, --filename <file>` | Select CSV and an optional output filename |
| `--donate` | Show the project's public donation options |

Standalone BIP39 mnemonic generation defaults to 12 words and supports 12, 15, 18, 21, or 24. `cw -m -c TON` defaults to 24 native TON words and supports an explicit length of 12 or 24. Generating a TON wallet with no supplied phrase uses 12 native TON words.

Wallet generation falls back to the chain default when `-f` is omitted or unrecognized. Recovery rejects an explicitly unrecognized format.

## Recover an existing wallet

Pipe one mnemonic from a trusted source to `--recover`. For example, this uses a public BIP39 test fixture.

```sh
printf '%s\n' 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about' |
  cw --recover -c BTC -f bech32
```

Select the original chain and format. On formats that support multiple addresses, `-n 3` normally derives indexes 0 through 2. BNB BEP2 and PulseChain indexed mode include the requested index, so `-n 2` derives indexes 0 through 2 in those modes. For PulseChain, match the original single-address or indexed mode because they use different derivation paths. TON requires a native TON mnemonic.

Pass the phrase through a pipe or input redirection to keep it out of the `cw` arguments. Use a private terminal because successful recovery displays wallet secrets. Recovery exits with status `1` if the phrase is missing or invalid, the chain or explicitly requested format is unknown, or the selected format lacks mnemonic recovery. See the [recovery guide](../apps/docs/recover.md) for more examples and troubleshooting.

## Threading

For wallet generation and recovery, the CLI defaults to half the logical CPUs, rounded down, with a minimum of one thread. Use `-t 1` to run in the CLI process or `-t 0` to use all but one logical CPU when possible. With multiple threads, the parent takes the first successful result, stops the workers, and handles output. See [Architecture](./ARCHITECTURE.md#sdk) for the SDK worker pool.

## CSV

`cw -D` writes `cw-output.csv`. For custom names, cw keeps the text before the first dot in the supplied path and appends `.csv`. If the path starts with a dot, cw falls back to `cw-output.csv`. For example, `cw -D wallets.backup.csv` writes `wallets.csv`, while `cw -D ./wallets.csv` writes `cw-output.csv`.

The header is `index,address,privateKey`. Alternate address forms can leave the `index` and `privateKey` fields empty. Rows can contain plaintext address private keys. On POSIX systems, cw creates files with mode `0600`, subject to the process umask. A successful export replaces any existing file at the resolved path. An existing destination must be a writable regular file. The terminal shows the mnemonic when available and the account extended private key when supported and requested with `-g`. A failed export exits with status `1`.

[More usage examples](../README.md#usage) · [Output styling](./OUTPUT-STYLING.md)
