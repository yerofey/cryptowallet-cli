---
layout: default
title: Node SDK
nav_order: 5
description: Install the v2 preview package and derive addresses using its public Node.js SDK.
permalink: /sdk/
---

# Node SDK

The v2 package exports `CryptoWalletSDK` as a Node.js ES module and includes TypeScript declarations. It requires Node.js 22.12.0 or later. Build the preview package from a v2 checkout. See [Releases and migration]({{ '/migration/' | relative_url }}) for the current release status.

## Install the preview package

From the v2 checkout, use Bun to install dependencies and build, then have npm pack the compiled files.

```sh
bun install --frozen-lockfile
bun run build
npm pack --ignore-scripts
```

In your Node project, install the tarball using the path and filename printed by `npm pack`.

```sh
npm install /path/to/yerofey-cryptowallet-cli-2.0.0-alpha.1.tgz
```

## Derive two Bitcoin addresses

Save this as `derive.mjs` in the project where you installed the tarball, then run `node derive.mjs`. The example uses a public BIP39 test mnemonic and prints only its public addresses.

```js
import { CryptoWalletSDK } from '@yerofey/cryptowallet-cli';

const mnemonic =
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const sdk = new CryptoWalletSDK({ defaultThreads: 2 });

try {
  const initialized = await sdk.initialize();
  if (!initialized.success) {
    throw new Error(initialized.error ?? 'SDK initialization failed');
  }

  const result = await sdk.generateWallet({
    chain: 'BTC',
    format: 'bech32',
    mnemonic,
    count: 2,
  });
  if (!result.success || !result.data) {
    throw new Error(result.error ?? 'Wallet generation failed');
  }

  for (const { index, address } of result.data.addresses) {
    console.log(index, address);
  }
} finally {
  await sdk.shutdown();
}
```

```text
0 bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu
1 bc1qnjg0jd8228aq7egyzacy8cys3knf9xvrerkf9g
```

Call `initialize()` before wallet generation and `shutdown()` when finished, including on error. Setting `defaultThreads` above `1` enables the SDK worker pool. An application can reuse one initialized instance for multiple calls and shut it down when the application exits.

## Work with the result

`generateWallet()` requires `chain` and accepts optional `format`, `mnemonic`, `count`, `prefix`, `suffix`, and `caseSensitive` settings. Omit `mnemonic` to generate a new wallet. The selected chain and format determine which options are supported. Query `getSupportedChains()` and `getAvailableFormats(chain)` after initialization for discovery.

Successful responses include `data.addresses`, with an `index`, an `address`, and a `privateKey` when available. `data` can also contain the mnemonic and extended private key. Keep those fields out of logs. To check a phrase separately, call `validateMnemonic(phrase, { chain })` and check both `success` and the boolean in `data`.
