import { describe, expect, it } from 'bun:test';
import fixtures from '../fixtures/expected-addresses.json';
import { GOLDEN_MNEMONIC_12 } from '../fixtures/golden-mnemonic.js';
import { runCli } from '../helpers/cli-runner.js';

const btcAddress = 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu';
const invalidMnemonic = GOLDEN_MNEMONIC_12.replace('about', 'abandon');

describe('Strict CLI recovery', () => {
  it('reads the BIP39 fixture from stdin and resolves the format case-insensitively', async () => {
    const result = await runCli(['--recover', '-c', 'btc', '-f', 'BECH32', '-t', '1'], {
      input: `  ${GOLDEN_MNEMONIC_12.replace(' ', '\t')}\r\n`,
    });
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toContain(btcAddress);
  });

  it('recovers a native TON mnemonic with multiple workers', async () => {
    const result = await runCli(['--recover', '-c', 'TON', '-f', 'w5', '-t', '2'], {
      input: `${fixtures._mnemonics.TON}\n`,
    });
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toContain(fixtures.TON.W5);
  });

  it.each([
    { args: ['-c', 'BTC', '-f', 'unknown'], input: GOLDEN_MNEMONIC_12, error: 'invalid recovery format' },
    { args: ['-c', 'BTC', '-f', ''], input: GOLDEN_MNEMONIC_12, error: 'invalid recovery format' },
    { args: ['-c', 'EVM', '-f', 'legacy'], input: GOLDEN_MNEMONIC_12, error: 'does not have selectable wallet formats' },
    { args: ['-c', 'XTZ'], input: GOLDEN_MNEMONIC_12, error: 'does not support mnemonic recovery' },
    { args: ['-c', 'unsupported'], input: GOLDEN_MNEMONIC_12, error: 'this chain is not supported' },
    { args: ['-c', 'BTC'], input: '', error: 'supply one complete recovery mnemonic' },
    { args: ['-c', 'BTC'], input: '12', error: 'supply one complete recovery mnemonic' },
    { args: ['-c', 'BTC'], input: invalidMnemonic, error: 'mnemonic is not valid' },
    { args: ['-c', 'BTC', '--mnemonic'], input: GOLDEN_MNEMONIC_12, error: '--recover cannot be combined' },
  ])('fails without displaying a wallet when $error', async ({ args, input, error }) => {
    const result = await runCli(['--recover', '-t', '1', ...args], { input });
    expect(result.timedOut).toBe(false);
    expect(result.exitCode).toBe(1);
    const output = result.stdout + result.stderr;
    expect(output).toContain(error);
    expect(output).not.toContain('Done!');
    expect(output).not.toContain(btcAddress);
    expect(output).not.toContain(GOLDEN_MNEMONIC_12);
    expect(output).not.toContain(invalidMnemonic);
  });

  it('preserves the legacy -m fallback for an unknown format', async () => {
    const result = await runCli(['-c', 'BTC', '-f', 'unknown', '-m', GOLDEN_MNEMONIC_12, '-t', '1']);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain(btcAddress);
  });

  it('preserves the legacy exit status for an invalid -m phrase', async () => {
    const result = await runCli(['-c', 'BTC', '-m', invalidMnemonic, '-t', '1']);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('mnemonic is not valid');
  });
});
