# TypeScript setup

Use Bun for dependency installation, builds, and tests. The installed CLI and SDK use Node.js 22.12.0 or newer.

```bash
bun install --frozen-lockfile
bun run tsc --version
bun run typecheck
bun run test
bun run build:clean
bun run verify-build
```

Keep the committed `bun.lock`. If a local install fails building an optional native dependency, retry with `bun install --frozen-lockfile --ignore-scripts`.

## Compiler and build

The TypeScript 7 compiler is installed as `@typescript/native` and provides `tsc`. The `typescript` alias provides the TypeScript 6 API that typed ESLint rules use. [TypeScript side-by-side setup](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-60)

The root build compiles `src/` into `dist/`. It copies `src/chains/` and marks the CLI executable. The npm package includes the Node CLI at `dist/cli/index.js`, the ESM SDK and declarations at `dist/sdk/index.*`, and the worker entry at `dist/workers/wallet-worker.js`. The `packages/*` workspaces are private scaffolds.

| Command | Purpose |
| --- | --- |
| `cw -c BTC` | Generate a Bitcoin wallet after [setting up the v2 CLI](../apps/docs/migration.md#try-the-typescript-v2-preview) |
| `bun run typecheck` | Check production TypeScript source |
| `bun run typecheck:tests` | Check the TypeScript test project |
| `bun run lint` | Lint production and workspace sources |
| `bun run test` | Run the default test selection |
| `bun run test:golden` | Run wallet derivation and legacy random-chain tests |
| `bun run build:clean` | Build from a clean output directory |
| `bun run verify-build` | Build and exercise the actual npm tarball |
| `bun run build:watch` | Build, then watch TypeScript source. Run a fresh build after changing chain JSON. |

See the [test guide](../tests/README.md) for the installed v1 comparator and the distribution checks.
