# Testing cw

Install dependencies with `bun install --frozen-lockfile`. Tests use Bun and public recovery fixtures.

| Command | Coverage |
| --- | --- |
| `bun run test` | The default selection in [scripts/run-default-tests.sh](../scripts/run-default-tests.sh) |
| `bun run test:golden` | Deterministic derivation and random-generation chain coverage |
| `bun test tests/sdk tests/workers` | SDK and source worker checks |
| `bun run verify-build` | Clean build plus CLI and SDK checks from the actual npm tarball |
| `npm run verify-release -- <tarball>` | Fresh npm install, CLI and SDK recovery checks, CSV checks, and packaged output comparison with cw 1.44.0 |
| `bun run test:all` | Build and run all test directories, including distribution and performance suites |
| `bun run typecheck:tests` | Check TypeScript in the test project |

Use `bun test <path>` for a targeted test. Use fixture mnemonics from `tests/fixtures/` and avoid including wallet output or clipboard contents from live use in logs. See [distribution checks](./distribution/README.md) for artifact verification.

To compare the v2 source CLI with an installed `cw` 1.44.0, run the compatibility suite directly.

```sh
CW_LEGACY_BIN=cw bun test --concurrency=1 tests/compatibility/master-diff.test.ts
```

For a v1 source checkout, set `CW_MASTER_CLI` to its `cli.js` and run the same test.

The default selection is a subset of the repository. Some suites explicitly skip cases based on their environment or coverage. Inspect the test summary for skips. A local run establishes results only for its runtime and platform.

## Pull request checks

The [PR workflow](../.github/workflows/pr-checks.yml) runs a single `Validate` job on `avrea-ubuntu-latest` with the minimum supported Node version. It installs the Bun lockfile, checks source and test types, lints, and runs the full suite. The last step installs the npm tarball in an empty consumer to verify dependency resolution, `cw --version`, and a fixed wallet recovery.

[Release checks](../.github/workflows/release-checks.yml) runs on pushes to `v2` and supports manual dispatch. It builds one tarball, then installs and verifies it on Linux, macOS, and Windows without publishing it. The Linux job runs CLI recovery and SDK worker derivation with egress blocked and compares deterministic packaged output with cw 1.44.0. See [distribution checks](./distribution/README.md) for local commands.

PR titles follow `type(scope): summary`, with an optional `!` for breaking changes. The [title formatter](../.github/workflows/format-pr-titles.yml) leaves titles already in that format alone and uses changed files to infer a missing scope. For squash merges, select **Pull request title** as the default commit message under the repository's pull request settings.

## Dependency checks

[Dependabot](../.github/dependabot.yml) proposes weekly Bun and GitHub Actions version updates after a seven-day cooldown. Bun patch updates and Actions patch and minor updates are grouped. Review and merge update PRs after the regular validation checks pass.

The [dependency audit](../.github/workflows/dependency-audit.yml) checks the Bun lockfile for high and critical advisories on dependency PRs, every Monday, and on demand. PR results are advisory while existing findings are being triaged. Scheduled and manual runs fail on those findings or a scan error. Run `bun audit --audit-level=high` locally for the same report.
