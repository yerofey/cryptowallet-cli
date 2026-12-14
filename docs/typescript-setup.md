# TypeScript setup

Use Bun for development and Node.js 22.12.0 or newer for the built CLI and SDK. From the repository root, install dependencies from `bun.lock` and check the source CLI.

```bash
bun install --frozen-lockfile
bun run cli --version
```

If an optional native dependency fails to build during a local install, `bun install --frozen-lockfile --ignore-scripts` skips dependency lifecycle scripts.

## Compiler and build

The TypeScript 7 compiler is installed as `@typescript/native` and provides `tsc`. Run `bun run tsc --version` to check which compiler the scripts use. The `typescript` alias provides the TypeScript 6 API used by typed ESLint rules. [TypeScript side-by-side setup](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-60)

The root build compiles `src/` into `dist/`, copies `src/chains/`, and marks the CLI executable on POSIX systems. The npm package includes the Node CLI at `dist/cli/index.js`, the ESM SDK and declarations at `dist/sdk/index.*`, and the worker entry at `dist/workers/wallet-worker.js`. The `packages/*` workspaces are private scaffolds.

```bash
bun run build
node dist/cli/index.js --version
```

Use `bun run build:watch` for TypeScript edits and rerun `bun run build` after changing chain JSON. Use `bun run build:clean` to rebuild from an empty `dist/`.

## Validate changes

```bash
bun run typecheck
bun run typecheck:tests
bun run lint
bun run test
```

`bun run test` runs the default selection. Use `bun run test:all` for the full suite and `bun run verify-build` to exercise the npm tarball. See the [test guide](../tests/README.md) for targeted runs, distribution checks, and comparison with v1.
