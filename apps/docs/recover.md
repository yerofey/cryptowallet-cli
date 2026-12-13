---
layout: default
title: Recover a wallet
nav_order: 2
description: Derive an existing address offline from its mnemonic, chain, format, and index.
permalink: /recover/
---

# Recover a wallet

The v2 CLI derives addresses and keys locally from an existing mnemonic. [Set up the v2 `cw` command]({{ '/migration/' | relative_url }}#try-the-typescript-v2-preview) and have the original chain, address format, address index, and a previously recorded public address ready so you can verify the result.

## Try it with a public test mnemonic

Pipe the [public BIP39 test mnemonic](https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki#test-vectors) into `cw`. This example uses a macOS or Linux shell.

```sh
printf '%s\n' 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about' |
  cw --recover -c BTC -f bech32 -t 1
```

In PowerShell, pipe the quoted test phrase directly into the same `cw --recover` command.

The output includes the Bitcoin Bech32 address `bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu` at index `0`. The test mnemonic and its keys are public. Use this example only for verification.

## Recover your own address

Run recovery in a private terminal. Standard input keeps the phrase out of the CLI arguments. Successful recovery displays the mnemonic and private keys, so keep the terminal output private as well.

1. Select the original chain with `-c` and its original address format with `-f`. Without `-f`, cw uses the chain default. See [Chains and formats]({{ '/chains/' | relative_url }}).
2. Pipe the phrase from a trusted local source or redirect input from a private backup containing one complete mnemonic. On macOS or Linux, use input redirection for an existing backup file.

   ```sh
   cw --recover -c BTC -f bech32 -t 1 < /path/to/private-mnemonic.txt
   ```

   In PowerShell, pipe the file into `cw`.

   ```powershell
   Get-Content -Raw -LiteralPath 'C:\path\to\private-mnemonic.txt' |
     cw --recover -c BTC -f bech32 -t 1
   ```

3. If the original wallet used multiple addresses, use `-n` to include the original index. For BTC Bech32 index `2`, use `-n 3`. BNB BEP2 and PulseChain indexed mode use an inclusive final index, so `-n 2` covers indexes `0` through `2` in those modes. For PulseChain, match the original single-address or indexed mode because they use different derivation paths.
4. Compare the recovered public address with your record before using the keys.

## If recovery fails

`--recover` returns status `1` for a missing or invalid mnemonic, an unknown chain or explicitly requested format, or a chain or format without mnemonic recovery support. Use a pipe or input redirection to supply the phrase. The CLI rejects combinations of `--recover` with `--mnemonic`, `--list`, `--version`, or `--donate`.

TON recovery needs a native TON mnemonic and the wallet version used to create the address, such as `-c TON -f w5`. Some legacy chains generate keys from random entropy. For those wallets, use the original private key backup. If the phrase validates and the address differs, check the chain, format, and index against your wallet record. Recovery uses cw's built-in derivation paths and offers no option for a custom path or BIP39 passphrase.
