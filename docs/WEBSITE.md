# Public documentation website

The Jekyll site builds from [`apps/docs/`](../apps/docs/). [Just the Docs](https://just-the-docs.com/) provides the documentation layout, navigation, and search. [WebTUI](https://webtui.ironclad.sh/) provides the homepage terminal frame and label. Bun bundles those two CSS components locally from the docs app's lockfile. Add public user guides to the app and keep contributor material in [`docs/`](./README.md). Keep private material outside the repository.

## Preview locally

Use Ruby 4.0 with Bundler and Bun. From the repository root, run the checks and start the preview.

```sh
bun run scripts/generate-website-chains.ts --check
(cd apps/docs && bun install --frozen-lockfile && bundle install)
(cd apps/docs && JEKYLL_ENV=production bun run build --destination ../../_site)
bun run scripts/verify-website.ts _site
(cd apps/docs && bun run dev)
```

Open [the local preview](http://127.0.0.1:4000/cryptowallet-cli/). The verifier checks the six rendered pages, internal URLs and heading links, the local search index, and theme assets. Use the monitor, sun, and moon icons in the header to preview System, Light, or Dark. On mobile, open the navigation menu to find them.

Update the catalog after changing chain metadata or aliases.

```sh
bun run scripts/generate-website-chains.ts
```

Use Jekyll's `relative_url` filter for site links so they work under the GitHub project path. Use public test vectors in command examples. The site hosts WebTUI, Bricolage Grotesque, and IBM Plex Mono locally. The assets include the [WebTUI license](../apps/docs/assets/licenses/webtui.txt) and the [font licenses](../apps/docs/assets/fonts/).

## Publish on GitHub Pages

1. Land the [docs workflow](../.github/workflows/docs.yml) on the repository's default branch. GitHub registers manual triggers from that branch.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. Run **Documentation** manually from **Actions** and select the branch or tag to publish. The `github-pages` environment must allow deployments from that ref.
4. Open [the public site](https://yerofey.github.io/cryptowallet-cli/) and check the Start page, a direct guide link, and search.

Pull requests build and verify the site on Avrea. A manual run publishes the verified site artifact.
