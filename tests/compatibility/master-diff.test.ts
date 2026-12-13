import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { runCli } from '../helpers/cli-runner.js';
import { GOLDEN_MNEMONIC_12 } from '../fixtures/golden-mnemonic.js';
import goldenWallets from '../fixtures/expected-addresses.json';

const legacySource = process.env['CW_MASTER_CLI'];
const legacyBin = process.env['CW_LEGACY_BIN'];
const compare = legacySource || legacyBin ? describe : describe.skip;

function runLegacy(args: string[], cwd: string, color: string) {
  const command = legacySource ? 'node' : legacyBin ?? 'cw';
  const commandArgs = legacySource ? [resolve(legacySource), ...args] : args;
  const result = spawnSync(command, commandArgs, {
    cwd,
    encoding: 'utf8',
    timeout: 20_000,
    env: { ...process.env, NODE_ENV: 'test', FORCE_COLOR: color, NO_COLOR: undefined },
  });
  if (result.error) throw result.error;
  if (result.status === null) throw new Error(`Legacy CLI terminated with ${result.signal ?? 'no exit status'}`);
  return { exitCode: result.status, stdout: result.stdout, stderr: result.stderr };
}

const recover = (...args: string[]) => ['-m', GOLDEN_MNEMONIC_12, '-t', '1', ...args];

compare('installed JavaScript CLI compatibility', () => {
  let scratch: string;
  beforeAll(() => { scratch = mkdtempSync(join(tmpdir(), 'cw-parity-')); });
  afterAll(() => { if (scratch) rmSync(scratch, { recursive: true, force: true }); });

  const cases: Array<[string, string[], string?]> = [
    ['list', ['-l']],
    ['list with ANSI and geek mode', ['-l', '-g'], '1'],
    ['donation menu', ['--donate']],
    ['default wallet recovery', recover()],
    ['BTC bech32 with geek mode', recover('-c', 'BTC', '-f', 'bech32', '-g')],
    ['BTC segwit QR with ANSI', recover('-c', 'BTC', '-f', 'segwit', '-q'), '1'],
    ['BTC HD addresses', recover('-c', 'BTC', '-n', '2')],
    ['legacy BTC format fallback', recover('-c', 'BTC', '-f', 'unknown')],
    ['EVM ignores a multi-address request', recover('-c', 'EVM', '-n', '2')],
    ['BNB BEP20 network note', recover('-c', 'BNB', '-f', 'BEP20')],
    ['BNB ERC20 network note with ANSI', recover('-c', 'BNB', '-f', 'ERC20'), '1'],
    ['ETC ERC20 network note', recover('-c', 'ETC', '-f', 'ERC20')],
    ['Harmony private key prefix', recover('-c', 'ONE')],
    ['Cardano Byron and staking information', recover('-c', 'ADA')],
    ['case-sensitive vanity prefix and suffix with ANSI', recover('-P', '9858E', '-S', 'da94'), '1'],
    ['Solana Base58 private key', ['-c', 'SOL', '-m', goldenWallets._mnemonics.SOL, '-t', '1']],
    ['TON W5 and bounceable address', ['-c', 'TON', '-m', goldenWallets._mnemonics.TON, '-f', 'w5', '-t', '1']],
    ['XRP alternate address', recover('-c', 'XRP')],
    ['Tron alias', recover('-c', 'TRX')],
    ['invalid chain', ['-c', 'NO_SUCH_TICKER']],
    ['invalid mnemonic', ['-c', 'BTC', '-m', 'not a valid phrase', '-t', '1']],
    ['mnemonic word-count fallback', ['-m', '13']],
  ];

  for (const [label, args, color = '0'] of cases) {
    test(label, async () => {
      const legacy = runLegacy(args, scratch, color);
      const { timedOut, ...current } = await runCli(args, {
        cwd: scratch,
        env: { FORCE_COLOR: color, NO_COLOR: undefined },
      });
      expect(timedOut).toBe(false);
      if (label === 'mnemonic word-count fallback') {
        const mask = (output: string) => output.replace(/^📄  .*$/m, '📄  [test phrase]');
        expect(mask(current.stdout)).toBe(mask(legacy.stdout));
        expect(current.exitCode).toBe(legacy.exitCode);
        expect(current.stderr).toBe(legacy.stderr);
      } else {
        expect(current).toEqual(legacy);
      }
    }, 30_000);
  }
});
