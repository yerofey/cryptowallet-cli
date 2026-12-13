# Terminal and file output

The CLI uses the JavaScript v1 terminal layout as the compatibility baseline. Plain output works when redirected. Terminal detection and Chalk determine ANSI colors. Automated color checks can set `FORCE_COLOR=1`.

| Command | Output |
| --- | --- |
| `cw`, `cw -c BTC` | Wallet heading, mnemonic when available, address rows, and chain or format footer |
| `cw -m` | Mnemonic word count, phrase, and usage text |
| `cw -l` | Legacy ticker ordering and table layout. `-g` leaves the list layout unchanged. |
| `cw -c BTC -q` | Address QR followed by the usual wallet fields |
| `cw -c BTC -g` | Additional derivation details, including the extended private key when the generator provides one |
| Vanity flags | Matching prefix and suffix are highlighted. The returned wallet keeps its complete address list. |
| `cw -D` | Exports `index,address,privateKey`, reports the result, and prints the mnemonic separately when available |

Address-only rows can have no key. Account extended private keys appear in geek output where supported. They never belong in a public-key field or a CSV column.

Use the production output tests and the installed CLI comparison described in the [test guide](../tests/README.md). Screenshots, CSVs, and command examples should use public fixtures.
