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

The v2 preview requires Bun to build and Node.js 22.12.0 or later to run. From the v2 checkout, install the packed CLI in a temporary directory and use its `cw` in the current shell.

### macOS and Linux

```sh
bun install --frozen-lockfile
bun run build
preview="$(mktemp -d)"
tarball="$(npm pack --ignore-scripts --silent --pack-destination "$preview")"
npm install --prefix "$preview" "$preview/$tarball"
export PATH="$preview/node_modules/.bin:$PATH"
cw --version
cw --list
```

### Windows PowerShell

```powershell
bun install --frozen-lockfile
bun run build
$preview = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $preview | Out-Null
$tarball = npm.cmd pack --ignore-scripts --silent --pack-destination $preview
npm.cmd install --prefix $preview (Join-Path $preview $tarball)
Set-Alias cw (Join-Path $preview 'node_modules\.bin\cw.cmd')
cw --version
cw --list
```

Run the v2 examples in the same shell after confirming that `cw --version` reports a `2.0.0` preview version. Use the [Node SDK guide]({{ '/sdk/' | relative_url }}) to pack and install v2 in a separate project.

## Check wallet recovery and scripts

- Recover from standard input with `--recover`. Use the original chain, format, and derivation index, then compare the result with a previously recorded public address. For TON, use a native TON mnemonic. Wallets generated from random entropy on some legacy chains require the original private key. See [Recover a wallet]({{ '/recover/' | relative_url }}).
- Preserve indexed generation settings for BNB BEP2 and PulseChain. In those modes `-n 2` covers indexes `0` through `2`.
- Check exit statuses in automation. v2 returns a nonzero status for invalid address counts, worker failures, failed CSV exports, and strict recovery errors. A vanity search has a finite attempt budget and checks a supplied mnemonic once.
- Review the [CSV contract]({{ '/cli/' | relative_url }}#export-csv) before consuming exports. Rows contain `index,address,privateKey`. Keep the exported plaintext keys and terminal output private.

The repository's release checks compare deterministic wallet output against `1.44.0` and test the packed CLI, strict recovery, SDK worker pool, and CSV behavior. You can run the build and distribution suite from a v2 checkout with `bun run verify-build`.
