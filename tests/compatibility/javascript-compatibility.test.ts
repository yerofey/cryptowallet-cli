import { describe, expect, it } from 'bun:test';
import { GOLDEN_MNEMONIC_12 } from '../fixtures/golden-mnemonic.js';
import { runCli, stripAnsi } from '../helpers/cli-runner.js';
import { firstWalletAddress } from '../helpers/output-assertions.js';

const recoveryArgs = ['-m', GOLDEN_MNEMONIC_12, '-t', '1'];
const evmNote = '🆒  You can use this wallet for Ethereum, Base or any other L1/L2/L3 chain (EVM compatible)';
const evmAddress = '0x9858EfFD232B4033E47d90003D41EC34EcaEda94';

describe('Legacy CLI output fixtures from cw 1.44.0', () => {
  it.each([
    ['BNB', 'BEP20'],
    ['BNB', 'ERC20'],
    ['ETC', 'ERC20'],
  ])('recovers the %s %s wallet and displays its EVM compatibility note', async (chain, format) => {
    const result = await runCli([...recoveryArgs, '-c', chain, '-f', format], {
      env: { FORCE_COLOR: '1', NO_COLOR: undefined },
    });

    expect(result.timedOut).toBe(false);
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe('');
    expect(firstWalletAddress(result.stdout)).toBe(evmAddress);
    expect(stripAnsi(result.stdout).split(/\r?\n/)).toContain(evmNote);
  });

  it('keeps the BNB BEP2 wallet on the legacy Binance address format', async () => {
    const result = await runCli([...recoveryArgs, '-c', 'BNB', '-f', 'BEP2']);

    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe('');
    expect(firstWalletAddress(result.stdout)).toBe('bnb1rxhz5vdv4fvdjye8gxqvfv0yvg20jtlwf4f38d');
    expect(result.stdout).not.toContain(evmNote);
  });

  it('recovers the Harmony wallet and prefixes the displayed key', async () => {
    const result = await runCli([...recoveryArgs, '-c', 'ONE']);

    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe('');
    expect(firstWalletAddress(result.stdout)).toBe('one1q6gkzcap0uruuu8r6sldxuu47pd4ww9w9t7tg6');
    expect(stripAnsi(result.stdout)).toMatch(/^🔑 {2}0x[0-9a-f]{64}$/m);
  });
});
