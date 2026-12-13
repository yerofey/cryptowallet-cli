import { join } from 'node:path';
import { GOLDEN_MNEMONIC_12 } from '../fixtures/golden-mnemonic.js';
import { CLI_ENTRY, DEFAULT_CLI_TIMEOUT_MS } from '../helpers/cli-runner.js';

const unavailableGenerators = join(import.meta.dir, '../helpers/unavailable-wallet-generators.ts');

describe('CLI wallet generator load errors', () => {
  it.each(['LTC', 'DOGE'])('reports an unavailable %s generator without generating a wallet', async (chainId) => {
    const child = Bun.spawn([
      process.execPath, '--preload', unavailableGenerators, CLI_ENTRY,
      '-c', chainId, '-t', '1', '-m', GOLDEN_MNEMONIC_12,
    ], { stdout: 'pipe', stderr: 'pipe', timeout: DEFAULT_CLI_TIMEOUT_MS });

    const [stdout, stderr, exitCode] = await Promise.all([
      child.stdout.text(),
      child.stderr.text(),
      child.exited,
    ]);

    expect(exitCode).toBe(1);
    expect(stdout).toContain(`Failed to load wallet generator for chain ${chainId}`);
    expect(stdout).not.toContain('Done!');
    expect(stdout).not.toContain(GOLDEN_MNEMONIC_12);
    expect(stderr).toContain('Test wallet generator load failure');
  });
});
