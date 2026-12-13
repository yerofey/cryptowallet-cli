---
layout: default
title: Start
nav_order: 1
permalink: /
description: Install cw, compare v1 and v2, and generate or recover a cryptocurrency wallet offline.
---

<section class="cw-hero">
  <div class="cw-hero-copy">
    <h1>Offline wallet generation<span>.</span></h1>
    <p>Generate and recover cryptocurrency wallets from your terminal. cw derives addresses and keys locally for Bitcoin, Ethereum, Solana, TON, and other chains.</p>
    <div class="cw-hero-actions">
      <a class="btn btn-primary" href="#install">Install cw</a>
      <a class="cw-hero-link" href="{{ '/recover/' | relative_url }}">Recover a wallet <span aria-hidden="true">→</span></a>
    </div>
  </div>
  <figure class="cw-terminal" box-="round">
    <figcaption><span class="cw-terminal-mark" aria-hidden="true">›_</span> cw <span class="cw-terminal-label" is-="badge" cap-="round" variant-="background0">Terminal example</span></figcaption>
    <pre><code><span class="cw-command">$ cw --version</span>
1.44.0

<span class="cw-command">$ cw --list</span>
<span class="cw-terminal-comment">All supported chains &amp; tickers:</span>

ADA  - Cardano
BCH  - Bitcoin Cash
BLK  - BlackCoin
BNB  - Binance Coin
BTC  - Bitcoin
<span class="cw-terminal-comment">…</span></code></pre>
  </figure>
</section>

## Install cw
{: #install }

<div class="cw-install">

<section class="cw-track" markdown="1">

### Stable v1
{: #stable-v1 }

Install JavaScript v1.44.0 from npm. Requires Node.js 18 or newer.

```sh
npm install -g @yerofey/cryptowallet-cli@1.44.0
cw --version
cw --list
```

</section>

<section class="cw-track" markdown="1">

### v2 Preview
{: #v2-preview }

[Set up the v2 `cw` command]({{ '/migration/' | relative_url }}#try-the-typescript-v2-preview) from a v2 checkout. You’ll need Bun to build it and Node.js 22.12 or newer to run it.

```sh
cw --version
cw --list
```

[Compare v1 and v2]({{ '/migration/' | relative_url }})

</section>

</div>

## Next steps

<ul class="cw-guide-links">
  <li><a href="{{ '/chains/' | relative_url }}">Choose a chain and format <span aria-hidden="true">→</span></a></li>
  <li><a href="{{ '/cli/' | relative_url }}">Find a CLI flag <span aria-hidden="true">→</span></a></li>
  <li><a href="{{ '/sdk/' | relative_url }}">Use the Node SDK <span aria-hidden="true">→</span></a></li>
</ul>
