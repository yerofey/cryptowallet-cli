# Terminal and file output

The CLI uses `v1.44.0` as the compatibility baseline for terminal layout. Terminal detection and Chalk determine ANSI colors. Automated color checks can set `FORCE_COLOR=1`.

| Command | Output |
| --- | --- |
| `cw`, `cw -c BTC` | Wallet heading, mnemonic when available, address rows, and chain or format footer |
| `cw -m` | Mnemonic word count, phrase, and usage text |
| `cw -l` | Legacy ticker ordering and table layout. `-g` leaves the list layout unchanged. |
| `cw -c BTC -q` | Wallet heading, address QR, and the remaining wallet fields |
| `cw -c BTC -g` | Additional derivation details, including the extended private key when the generator provides one |
| Vanity flags | Matching prefixes and suffixes appear in magenta when ANSI color is enabled. When cw finds a match, it shows the first address, matching addresses, and any other addresses the generator marks for display. It shows private keys, when available, only for the first and matching addresses. |
| `cw -D` | Exports every generated address row to CSV. The mnemonic and any account extended key requested with `-g` appear in the terminal before the export result. |

Address-only rows can have an empty private-key field. See the [CLI reference](./CLI.md#csv) for CSV fields and file permissions.

Check styling changes with the [production snapshots](../tests/core/services/OutputService.snapshot.test.ts) and the installed v1 comparison in the [test guide](../tests/README.md). Use public fixtures in screenshots, CSV examples, and command transcripts.
