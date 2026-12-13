---
layout: default
title: Releases and migration
nav_order: 6
description: Install the published v1 release, try the v2 preview, and check compatibility before switching.
permalink: /migration/
---

# Releases and migration

## Install the published CLI

The npm `latest` tag currently installs `1.44.0`, the JavaScript release. It requires Node.js 18 or later. You can pin that version if you need to keep the same CLI behavior across machines. See the [npm package](https://www.npmjs.com/package/@yerofey/cryptowallet-cli).

```sh
npm install -g @yerofey/cryptowallet-cli@1.44.0
cw --version
```

## Try the TypeScript v2 preview

The v2 alpha requires Node.js 22.12.0 or later. Install it from npm’s `next` tag.

```sh
npm install -g @yerofey/cryptowallet-cli@next
cw --version
cw --list
```

Confirm that `cw --version` reports a `2.0.0` preview version before running the v2 examples. To switch back to the stable CLI, reinstall `1.44.0` using the command above. For a project install, see the [Node SDK guide]({{ '/sdk/' | relative_url }}).

## Check wallet recovery and scripts

- Recover from standard input with `--recover`. Use the original chain, format, and derivation index, then compare the result with a previously recorded public address. For TON, use a native TON mnemonic. Wallets generated from random entropy on some legacy chains require the original private key. See [Recover a wallet]({{ '/recover/' | relative_url }}).
- Preserve indexed generation settings for BNB BEP2 and PulseChain. In those modes `-n 2` covers indexes `0` through `2`.
- Check exit statuses in automation. v2 returns a nonzero status for invalid address counts, worker failures, failed CSV exports, and strict recovery errors. A vanity search has a finite attempt budget and checks a supplied mnemonic once.
- Review the [CSV contract]({{ '/cli/' | relative_url }}#export-csv) before consuming exports. Rows contain `index,address,privateKey`. Keep the exported plaintext keys and terminal output private.

The repository's release checks compare deterministic wallet output against `1.44.0` and test the packed CLI, strict recovery, SDK worker pool, and CSV behavior. You can run the build and distribution suite from a v2 checkout with `bun run verify-build`.
