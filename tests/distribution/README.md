# Distribution checks

Run `bun run verify-build` to compile the canonical TypeScript source and check the npm tarball. The suite extracts the artifact into a temporary consumer, checks the CLI executable, assets, worker entry, and SDK types, then runs the Node CLI and imports the SDK from that consumer. It reuses the frozen development dependencies so the check can run offline.

[Release checks](../../.github/workflows/release-checks.yml) runs on pushes to `v2` and supports manual dispatch. It packs once and installs the same tarball in a clean npm consumer on Linux, macOS, and Windows. It checks the launcher, strict BTC recovery from stdin, the public SDK and its worker pool, CSV creation and overwrite, and mode `0600` on POSIX. The Linux job runs CLI recovery and SDK worker derivation in a Docker container with only loopback networking after installation. It also compares deterministic wallet output and exit status with cw 1.44.0. CSV is checked against the v2 contract because the legacy exporter can exit before writing its rows.

Verify an existing tarball locally with `npm run verify-release -- path/to/cw.tgz`. Add `--smoke` for the platform smoke checks alone. On Linux with Docker, add `--networkless` to run the CLI recovery and SDK worker checks without external networking.
