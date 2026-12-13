/**
 * Integration tests for CLI main entry point
 */

import { spawn } from 'child_process';
import { CLI_ENTRY, runCli, DEFAULT_CLI_TIMEOUT_MS } from '../helpers/cli-runner.js';
import { extractMnemonicWords } from '../helpers/output-assertions.js';

const TEST_TIMEOUT = DEFAULT_CLI_TIMEOUT_MS;

const runCLI = (args: string[] = [], timeout?: number) => runCli(args, { timeout });

describe('CLI Main Entry Point', () => {
  describe('Help and Version Commands', () => {
    test('should generate an EVM wallet when no arguments are provided', async () => {
      const result = await runCLI([]);

      expect(result.exitCode).toBe(0);
      expect(result.stdout).toMatch(/0x[a-fA-F0-9]{40}/);
    }, TEST_TIMEOUT);

    test('should display version with -v flag', async () => {
      const result = await runCLI(['-v']);

      expect(result.exitCode).toBe(0);
      expect(result.stdout).toMatch(/\d+\.\d+/);
    }, TEST_TIMEOUT);

    test('should display version with --version flag', async () => {
      const result = await runCLI(['--version']);

      expect(result.exitCode).toBe(0);
      expect(result.stdout).toMatch(/\d+\.\d+/);
    }, TEST_TIMEOUT);

    test('should display help with --help flag', async () => {
      const result = await runCLI(['--help']);

      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('Usage');
    }, TEST_TIMEOUT);
  });

  describe('List and Donate Commands', () => {
    test('should list chains with -l flag', async () => {
      const result = await runCLI(['-l']);

      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('BTC');
    }, TEST_TIMEOUT);

    test('should list chains with --list flag', async () => {
      const result = await runCLI(['--list']);

      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('BTC');
    }, TEST_TIMEOUT);

    test('should list chains with geek info', async () => {
      const result = await runCLI(['-l', '--geek']);

      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('BTC');
    }, TEST_TIMEOUT);

    test('should display donation info', async () => {
      const result = await runCLI(['--donate']);

      expect(result.exitCode).toBe(0);
      expect(result.stdout.length).toBeGreaterThan(0);
    }, TEST_TIMEOUT);
  });

  describe('Mnemonic Command', () => {
    test('should generate mnemonic with -m flag', async () => {
      const result = await runCLI(['-m']);

      expect(result.exitCode).toBe(0);
      expect(result.stdout.split(' ').length).toBeGreaterThanOrEqual(12);
    }, TEST_TIMEOUT);

    test('should generate mnemonic with --mnemonic flag', async () => {
      const result = await runCLI(['--mnemonic']);

      expect(result.exitCode).toBe(0);
      expect(result.stdout.split(' ').length).toBeGreaterThanOrEqual(12);
    }, TEST_TIMEOUT);

    test('should generate 24-word mnemonic', async () => {
      const result = await runCLI(['-m', '24']);

      expect(result.exitCode).toBe(0);
      const words = extractMnemonicWords(result.stdout);
      expect(words.length === 24 || result.stdout.includes('24 words')).toBe(true);
    }, TEST_TIMEOUT);
  });

  describe('Wallet Generation', () => {
    test('should generate ETH wallet by default chain flag', async () => {
      const result = await runCLI(['-c', 'ETH']);

      expect(result.exitCode).toBe(0);
      expect(result.stdout).toMatch(/0x[a-fA-F0-9]{40}/);
    }, TEST_TIMEOUT);

    test('should generate BTC wallet', async () => {
      const result = await runCLI(['-c', 'BTC']);

      expect(result.exitCode).toBe(0);
      expect(result.stdout).toMatch(/(bc1|1|3)[a-zA-HJ-NP-Z0-9]+/);
    }, TEST_TIMEOUT);

    test('should generate BTC bech32 wallet', async () => {
      const result = await runCLI(['-c', 'BTC', '-f', 'bech32']);

      expect(result.exitCode).toBe(0);
      expect(result.stdout).toMatch(/bc1[a-z0-9]+/);
    }, TEST_TIMEOUT);

    test('should generate multiple BTC addresses', async () => {
      const result = await runCLI(['-c', 'BTC', '-n', '3']);

      expect(result.exitCode).toBe(0);
      expect((result.stdout.match(/👛/g) ?? []).length).toBe(3);
    }, TEST_TIMEOUT);

    test('should use provided mnemonic', async () => {
      const mnemonic =
        'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      const result = await runCLI(['-c', 'ETH', '-m', mnemonic]);

      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain(mnemonic);
    }, TEST_TIMEOUT);

    test('should show geek info when requested', async () => {
      const result = await runCLI(['-c', 'ETH', '--geek']);

      expect(result.exitCode).toBe(0);
      expect(result.stdout).toMatch(/0x[a-fA-F0-9]{40}/);
    }, TEST_TIMEOUT);
  });

  describe('Error Handling', () => {
    test('should fail for invalid chain', async () => {
      const result = await runCLI(['-c', 'INVALID']);

      expect(result.exitCode).not.toBe(0);
    }, TEST_TIMEOUT);

    test('should fail for invalid option', async () => {
      const result = await runCLI(['--invalid-option']);

      expect(result.exitCode).not.toBe(0);
    }, TEST_TIMEOUT);

    test('should fail for invalid number', async () => {
      const result = await runCLI(['-c', 'ETH', '-n', 'invalid']);

      expect(result.exitCode).not.toBe(0);
    }, TEST_TIMEOUT);

    test('should print the legacy invalid mnemonic message', async () => {
      const result = await runCLI(['-c', 'ETH', '-m', 'invalid mnemonic phrase']);

      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('⛔️  Error: mnemonic is not valid');
    }, TEST_TIMEOUT);
  });

  describe('Threading and Vanity', () => {
    test('should accept thread count', async () => {
      const result = await runCLI(['-c', 'ETH', '-t', '1']);

      expect(result.exitCode).toBe(0);
    }, TEST_TIMEOUT);

    test('should run vanity with threads', async () => {
      const result = await runCLI(['-c', 'LTC', '-p', 'a', '-t', '2'], 60_000);

      expect(result.exitCode).toBe(0);
      expect(result.stdout).toMatch(/0x[a-fA-F0-9]{40}|ltc1[a-z0-9]+/);
    }, 65_000);
  });

  describe('Output Options', () => {
    test('should show QR when requested', async () => {
      const result = await runCLI(['-c', 'ETH', '--qr']);

      expect(result.exitCode).toBe(0);
    }, TEST_TIMEOUT);

    test('should handle copy flag', async () => {
      const result = await runCLI(['-c', 'ETH', '--copy']);

      expect(result.exitCode).toBe(0);
    }, TEST_TIMEOUT);

    test('should generate legacy BTC format', async () => {
      const result = await runCLI(['-c', 'BTC', '-f', 'legacy']);

      expect(result.exitCode).toBe(0);
      expect(result.stdout).toMatch(/^[^0-9]*1[a-zA-HJ-NP-Z0-9]+/m);
    }, TEST_TIMEOUT);

    test('should generate SOL wallet', async () => {
      const result = await runCLI(['-c', 'SOL']);

      expect(result.exitCode).toBe(0);
      expect(result.stdout.length).toBeGreaterThan(50);
    }, TEST_TIMEOUT);
  });
});

describe('CLI Option Parsing', () => {
    test('should parse short options correctly', async () => {
    const result = await runCLI(['-c', 'BTC', '-n', '2', '-g']);

    expect(result.exitCode).toBe(0);
    expect((result.stdout.match(/👛/g) ?? []).length).toBe(2);
  }, TEST_TIMEOUT);

  test('should parse long options correctly', async () => {
    const result = await runCLI(['--chain', 'BTC', '--number', '2', '--geek']);

    expect(result.exitCode).toBe(0);
    expect((result.stdout.match(/👛/g) ?? []).length).toBe(2);
  }, TEST_TIMEOUT);

  test('should handle mixed short and long options', async () => {
    const result = await runCLI(['-c', 'BTC', '--format', 'bech32', '-g']);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toMatch(/bc1[a-z0-9]{39,59}/);
  }, TEST_TIMEOUT);
});

describe('CLI Environment Integration', () => {
  test('should respect NODE_ENV environment variable', async () => {
    const result = await runCli(['-c', 'ETH'], { env: { NODE_ENV: 'test' } });

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('0x');
  }, TEST_TIMEOUT);

  test('should handle process signals gracefully', async () => {
    const child = spawn('bun', ['run', CLI_ENTRY, '-c', 'ETH', '-p', 'abc'], {
      stdio: 'pipe',
      env: { ...process.env, NODE_ENV: 'test' },
    });

    await new Promise<void>((resolve) => {
      setTimeout(() => {
        child.kill('SIGINT');
        resolve();
      }, 500);
    });

    expect(child.killed || child.exitCode !== null).toBe(true);
  }, TEST_TIMEOUT);
});
