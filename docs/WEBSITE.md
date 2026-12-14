# Public documentation website

The public guides live in [`apps/docs/`](../apps/docs/). Jekyll and [Just the Docs](https://just-the-docs.com/) provide the layout, navigation, and search. Bun bundles the terminal frame and label CSS from [WebTUI](https://webtui.ironclad.sh/) for the homepage. Keep contributor material in [`docs/`](./README.md).

## Preview locally

With Ruby 4.0, Bundler, and Bun installed, run these commands from the repository root.

```sh
(cd apps/docs && bun install --frozen-lockfile && bundle install)
(cd apps/docs && bun run dev)
```

Open [the local preview](http://127.0.0.1:4000/cryptowallet-cli/). For theme changes, check System, Light, and Dark in the header selector or the mobile navigation menu.

## Update and verify the site

Regenerate `apps/docs/chains.md` after changing chain metadata or aliases.

```sh
bun run scripts/generate-website-chains.ts
```

Run the same checks as the [Documentation workflow](../.github/workflows/docs.yml). The verifier checks the rendered pages, internal links and fragments, the search index, and theme assets.

```sh
bun run scripts/generate-website-chains.ts --check
(cd apps/docs && JEKYLL_ENV=production bun run build --destination ../../_site)
bun run scripts/verify-website.ts _site
```

Use Jekyll's `relative_url` filter for site links so they work under `/cryptowallet-cli/`. Use public test vectors in command examples. See the local [WebTUI license](../apps/docs/assets/licenses/webtui.txt) and [font licenses](../apps/docs/assets/fonts/) when updating site assets.

## Publish on GitHub Pages

1. In **Settings → Pages**, set **Source** to **GitHub Actions**.
2. Run **Documentation** manually from **Actions** and select the branch or tag to publish. The `github-pages` environment must allow deployments from that ref.
3. Open [the public site](https://yerofey.github.io/cryptowallet-cli/) and check the Start page, a direct guide link, and search.

The workflow verifies pull requests that touch the site, catalog inputs, or verification scripts. A manual run also publishes the verified artifact.
