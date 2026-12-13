/**
 * End-to-end tests for all CLI commands and options
 * These tests verify complete CLI functionality from command-line input to output
 */

import { join } from 'path';
import { mkdtemp, readdir, readFile, rm } from 'fs/promises';
import { tmpdir } from 'os';
import {
  extractMnemonicWords,
  expectHasBtcAddress,
  expectHasEthAddress,
  countWalletAddresses,
  firstWalletAddress,
} from '../helpers/output-assertions.js';
import { runCli, DEFAULT_CLI_TIMEOUT_MS } from '../helpers/cli-runner.js';
import { GOLDEN_MNEMONIC_12 } from '../fixtures/golden-mnemonic.js';

describe('CLI Commands End-to-End Tests', () => {
  const TEST_TIMEOUT = DEFAULT_CLI_TIMEOUT_MS;

  const runCLI = runCli;

  describe('Basic Commands', () => {
    it('should display version information', async () => {
      const result = await runCLI(['--version']);
      
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toMatch(/\d+\.\d+\.\d+/);
      expect(result.stderr).toBe('');
      expect(result.timedOut).toBe(false);
    });

    it('should display help information', async () => {
      const result = await runCLI(['--help']);
      
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('Usage:');
      expect(result.stdout).toContain('Options:');
      expect(result.stderr).toBe('');
    });

    it('should list supported chains', async () => {
      const result = await runCLI(['--list']);
      
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('All supported chains & tickers');
      expect(result.stdout).toMatch(/BTC.*Bitcoin/);
      expect(result.stdout).toMatch(/ETH.*Ethereum/);
      expect(result.stderr).toBe('');
    });

    it('should display donation information', async () => {
      const result = await runCLI(['--donate']);
      
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('donation');
      expect(result.stderr).toBe('');
    });
  });

  describe('Mnemonic Generation', () => {
    it('should generate 12-word mnemonic by default', async () => {
      const result = await runCLI(['--mnemonic']);
      
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      
      const words = extractMnemonicWords(result.stdout);
      expect(words).toHaveLength(12);
      words.forEach((word) => {
        expect(word).toMatch(/^[a-z]+$/);
      });
    });

    it.each([12, 15, 18, 21, 24])('should generate a %i-word mnemonic', async (count) => {
      const result = await runCLI(['--mnemonic', count.toString()]);
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(extractMnemonicWords(result.stdout)).toHaveLength(count);
    }, TEST_TIMEOUT);

    it('should use the legacy default for an unsupported generic mnemonic count', async () => {
      const result = await runCLI(['-m', '13']);
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(extractMnemonicWords(result.stdout)).toHaveLength(12);
    });

    it.each([12, 24])('should generate and label a %i-word TON mnemonic', async (count) => {
      const result = await runCLI(['-c', 'TON', '-m', count.toString()]);
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain(`${count} words mnemonic`);
      expect(extractMnemonicWords(result.stdout)).toHaveLength(count);
    }, TEST_TIMEOUT);

    it('should copy mnemonic to clipboard when requested', async () => {
      const result = await runCLI(['--mnemonic', '--copy']);
      
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      
      const words = extractMnemonicWords(result.stdout);
      expect(words).toHaveLength(12);
    });
  });

  describe('Wallet Generation', () => {
    it('should generate default wallet (Ethereum)', async () => {
      const result = await runCLI([]);
      
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('Done!');
      expectHasEthAddress(result.stdout);
    });

    it('should generate Bitcoin wallet', async () => {
      const result = await runCLI(['-c', 'BTC']);
      
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('Done!');
      expectHasBtcAddress(result.stdout);
    });

    it('should generate wallet with custom mnemonic', async () => {
      const mnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      const result = await runCLI(['-c', 'BTC', '-m', mnemonic]);
      
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain(mnemonic);
    });

    it('should generate multiple addresses', async () => {
      const result = await runCLI(['-c', 'BTC', '-n', '3']);
      
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      
      expect(countWalletAddresses(result.stdout)).toBe(3);
    });

    it('should generate wallet with specific format', async () => {
      const result = await runCLI(['-c', 'BTC', '-f', 'bech32']);
      
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('bech32');
      expect(result.stdout).toMatch(/bc1[a-z0-9]{39,59}/);
    });

    it('should display QR code when requested', async () => {
      const result = await runCLI(['-c', 'BTC', '--qr']);
      
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('█'); // QR code characters
    });

    it('should copy the winning mnemonic once when multiple workers are requested', async () => {
      const directory = await mkdtemp(join(tmpdir(), 'cw-clipboard-'));
      const capture = join(directory, 'copied');
      try {
        const result = await runCLI(['-c', 'BTC', '-m', GOLDEN_MNEMONIC_12, '-t', '2', '--copy'], {
          env: { CW_TEST_CLIPBOARD_FILE: capture },
        });
        expect(result.exitCode).toBe(0);
        expect(result.stderr).toBe('');
        expect(result.stdout.match(/Mnemonic copied/g)).toHaveLength(1);
        expect(await readFile(capture, 'utf-8')).toBe(GOLDEN_MNEMONIC_12);
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    }, TEST_TIMEOUT);
  });

  describe('CSV Export', () => {
    let directory: string;

    beforeEach(async () => {
      directory = await mkdtemp(join(tmpdir(), 'cw-csv-'));
    });

    afterEach(async () => {
      await rm(directory, { recursive: true, force: true });
    });

    it('should export to CSV with the default filename', async () => {
      const result = await runCLI(['-c', 'BTC', '--csv', '-t', '1'], { cwd: directory });
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('successfully saved');
      expect(await readFile(join(directory, 'cw-output.csv'), 'utf8')).toStartWith('index,address,privateKey\n');
    });

    it('should use the legacy custom filename normalization', async () => {
      const result = await runCLI(['-c', 'BTC', '--csv', 'cross.vector.csv', '-t', '1'], { cwd: directory });
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('successfully saved');
      expect(await readFile(join(directory, 'cross.csv'), 'utf8')).toStartWith('index,address,privateKey\n');
    });

    it('returns an error status when the export cannot be written', async () => {
      const result = await runCLI([
        '-c', 'BTC', '-m', GOLDEN_MNEMONIC_12, '-t', '1', '--csv', 'missing/export.csv',
      ], { cwd: directory });

      expect(result.timedOut).toBe(false);
      expect(result.exitCode).toBe(1);
      expect(result.stdout).toContain('Error: failed to generate a file');
      expect(result.stdout).not.toContain('successfully saved');
      expect(await readdir(directory)).toEqual([]);
    }, TEST_TIMEOUT);

    it('should export only one set of CSV rows with multiple workers', async () => {
      const result = await runCLI([
        '-c', 'BTC', '-m', GOLDEN_MNEMONIC_12, '-n', '3', '-t', '2', '--csv', 'test-cw-output.csv',
      ], { cwd: directory });

      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout.match(/successfully saved/g)).toHaveLength(1);
      const csv = await readFile(join(directory, 'test-cw-output.csv'), 'utf8');
      expect(csv.trimEnd().split('\n')).toHaveLength(4);
      expect(csv).not.toContain(GOLDEN_MNEMONIC_12);
    }, TEST_TIMEOUT);
  });

  describe('Vanity Address Generation', () => {
    it('should generate the expected address with a case-sensitive prefix', async () => {
      const result = await runCLI(['-P', '9858Ef', '-m', GOLDEN_MNEMONIC_12, '-t', '2']);
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(firstWalletAddress(result.stdout)).toMatch(/^0x9858Ef/);
    }, TEST_TIMEOUT);

    it('should generate the expected address with a case-sensitive suffix', async () => {
      const result = await runCLI(['-S', 'da94', '-m', GOLDEN_MNEMONIC_12, '-t', '2']);
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(firstWalletAddress(result.stdout)).toMatch(/da94$/);
    }, TEST_TIMEOUT);

    it('should report both constraints without extra warnings', async () => {
      const result = await runCLI(['-p', '985', '-s', 'da94', '-m', GOLDEN_MNEMONIC_12, '-t', '2']);
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('with "985" prefix and "da94" suffix');
      expect(countWalletAddresses(result.stdout)).toBe(1);
    }, TEST_TIMEOUT);
  });

  describe('Error Handling', () => {
    it('should handle unsupported chain', async () => {
      const result = await runCLI(['-c', 'INVALID']);
      
      expect(result.exitCode).toBe(1);
      expect(result.stdout + result.stderr).toMatch(/not supported/i);
    });

    it('should print the legacy invalid mnemonic message', async () => {
      const result = await runCLI(['-c', 'BTC', '-m', 'invalid mnemonic phrase', '-t', '1']);
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('⛔️  Error: mnemonic is not valid');
    });

    it('should trim the ticker and fall back to the default format', async () => {
      const result = await runCLI(['-c', ' BTC ', '-f', 'invalid_format', '-t', '1']);
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('BTC (bech32) wallet:');
    });

    it('should reject an unsupported chain when generating mnemonic words', async () => {
      const result = await runCLI(['-m', '12', '-c', 'INVALID']);
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toBe('');
      expect(result.stdout).toBe('⛔️  Error: this chain is not supported!\n');
    });

    it('should handle invalid number of addresses', async () => {
      const result = await runCLI(['-c', 'BTC', '-n', '0']);
      
      expect(result.exitCode).toBe(1);
      expect(result.stdout + result.stderr).toMatch(/number|positive|addresses/i);
    });

    it.each(['0', '-1'])('should use all available workers for a thread count of %s', async (threads) => {
      const result = await runCLI(['-c', 'BTC', '-t', threads]);
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toMatch(/Using [^\n]*thread/);
    }, TEST_TIMEOUT);
  });

  describe('Output Formatting', () => {
    it('should format output consistently', async () => {
      const result = await runCLI(['-c', 'BTC']);
      
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('Done!');
      expectHasBtcAddress(result.stdout);
      expect(extractMnemonicWords(result.stdout)).toHaveLength(12);
    });

    it('should handle geek mode output', async () => {
      const result = await runCLI(['-c', 'BTC', '--geek']);
      
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toMatch(/path|🗂/i);
    });

    it('should format multiple addresses correctly', async () => {
      const result = await runCLI(['-c', 'BTC', '-n', '2']);
      
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(countWalletAddresses(result.stdout)).toBe(2);
    });
  });

  describe('Environment Variables', () => {
    it('should respect NODE_ENV=development', async () => {
      const result = await runCLI(['-c', 'BTC'], { 
        env: { NODE_ENV: 'development' } 
      });
      
      expect(result.exitCode).toBe(0);
      // Development mode might include additional debug information
    });

    it('should handle missing environment gracefully', async () => {
      const result = await runCLI(['-c', 'BTC'], { 
        env: {} // Empty environment
      });
      
      expect(result.exitCode).toBe(0);
      expectHasBtcAddress(result.stdout);
    });
  });

  describe('Integration with System', () => {
    it('should work as global command', async () => {
      // This test assumes the CLI is built and available
      const result = await runCLI(['--version']);
      
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toMatch(/\d+\.\d+\.\d+/);
    });

    it('should handle different terminal environments', async () => {
      const result = await runCLI(['-c', 'BTC'], {
        env: { 
          TERM: 'dumb', // Simulate basic terminal
          NO_COLOR: '1' // Disable colors
        }
      });
      
      expect(result.exitCode).toBe(0);
      expectHasBtcAddress(result.stdout);
    });
  });
});
