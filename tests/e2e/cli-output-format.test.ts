/**
 * End-to-end tests for CLI output format consistency
 * Tests that verify the complete CLI output matches expected format patterns
 */

import { runCli, stripAnsi as stripAnsiCodes } from '../helpers/cli-runner.js';
import { GOLDEN_MNEMONIC_12 } from '../fixtures/golden-mnemonic.js';

const runCLICommand = (args: string[], timeout?: number) => runCli(args, { timeout });

// Helper function to validate stderr (allow warnings)
const validateStderr = (stderr: string): void => {
  if (stderr.length > 0) {
    // Allow warnings like TronWalletGenerator loading issues
    expect(stderr).toMatch(/Failed to load.*WalletGenerator/);
  }
};

describe('CLI Output Format E2E Tests', () => {
  // Allow explicitly opting out of process-spawning tests.
  const skipE2E = process.env['SKIP_E2E_TESTS'] === 'true';

  beforeAll(() => {
    if (skipE2E) {
      console.log('Skipping E2E tests (SKIP_E2E_TESTS=true)');
    }
  });

  describe('Bitcoin Wallet Generation', () => {
    const conditionalTest = skipE2E ? it.skip : it;
    conditionalTest('should generate Bitcoin wallet with proper format', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'BTC']);

      expect(exitCode).toBe(0);
      validateStderr(stderr);

      const output = stripAnsiCodes(stdout);
      
      // Check for expected format patterns
      expect(output).toMatch(/✨.*Done!.*BTC.*wallet:/);
      expect(output).toMatch(/📄.*[a-z\s]+/); // Mnemonic pattern
      expect(output).toMatch(/👛.*bc1[a-z0-9]+/); // Bitcoin bech32 address pattern
      expect(output).toMatch(/🔑.*[A-Za-z0-9]+/); // Private key pattern
      expect(output).toContain('You can create different wallet formats');
      expect(output).toContain('💾  You can import this wallet');
      expect(output).toContain('🙏  Consider supporting this project');
    }, 15000);

    conditionalTest('should generate Bitcoin wallet with specific format', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'BTC', '-f', 'legacy']);

      expect(exitCode).toBe(0);
      validateStderr(stderr);

      const output = stripAnsiCodes(stdout);
      
      // Check for legacy format
      expect(output).toContain('BTC (legacy) wallet:');
      expect(output).toMatch(/👛.*1[A-Za-z0-9]+/); // Bitcoin legacy address pattern
    }, 15000);

    conditionalTest('should handle case-insensitive chain names', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'btc']);

      expect(exitCode).toBe(0);
      validateStderr(stderr);

      const output = stripAnsiCodes(stdout);
      
      // Should show canonical chain name
      expect(output).toContain('BTC (bech32) wallet:');
      expect(output).toContain('wallet:');
    }, 15000);
  });

  describe('Ethereum Wallet Generation', () => {
    const conditionalTest = skipE2E ? it.skip : it;
    conditionalTest('should generate Ethereum wallet with proper format', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'ETH']);

      expect(exitCode).toBe(0);
      validateStderr(stderr);

      const output = stripAnsiCodes(stdout);
      
      // Check for expected format patterns
      expect(output).toMatch(/✨.*Done!.*ETH.*wallet:/);
      expect(output).toMatch(/📄.*[a-z\s]+/); // Mnemonic pattern
      expect(output).toMatch(/👛.*0x[a-fA-F0-9]{40}/); // Ethereum address pattern
      expect(output).toMatch(/🔑.*[a-fA-F0-9]{64}/); // Ethereum private key (master: no 0x prefix)
      expect(output).toMatch(/You can use this wallet for Ethereum|EVM compatible/);
      expect(output).toContain('💾  You can import this wallet');
      expect(output).toContain('🙏  Consider supporting this project');
    }, 15000);

    conditionalTest('should handle Ethereum aliases', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'ethereum']);

      expect(exitCode).toBe(0);
      validateStderr(stderr);

      const output = stripAnsiCodes(stdout);
      
      // Should show canonical chain name
      expect(output).toContain('ETH wallet:');
    }, 15000);
  });

  describe('QR Code Display', () => {
    const conditionalTest = skipE2E ? it.skip : it;
    conditionalTest('should display QR code when requested', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'BTC', '-q']);

      expect(exitCode).toBe(0);
      validateStderr(stderr);

      const output = stripAnsiCodes(stdout);
      
      // Check for QR code elements
      expect(output).toMatch(/📷|QR code/i);
      // QR code content will vary based on terminal support
    }, 15000);
  });

  describe('Multiple Addresses', () => {
    const conditionalTest = skipE2E ? it.skip : it;
    conditionalTest('should generate multiple addresses with proper indexing', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'BTC', '-n', '3']);

      expect(exitCode).toBe(0);
      // Allow warnings like TronWalletGenerator loading issues
      if (stderr.length > 0) {
        expect(stderr).toMatch(/Failed to load.*WalletGenerator/);
      }

      const output = stripAnsiCodes(stdout);
      
      // Check for multiple address patterns
      expect((output.match(/👛/g) ?? []).length).toBe(3);
      
      // Count Bitcoin addresses
      const addressMatches = output.match(/bc1[a-z0-9]+/g);
      expect(addressMatches).toHaveLength(3);
    }, 20000);
  });

  describe('Error Handling', () => {
    const conditionalTest = skipE2E ? it.skip : it;
    conditionalTest('should display the legacy unsupported-chain message', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'INVALID']);
      expect(exitCode).toBe(1);
      expect(stderr).toBe('');
      expect(stripAnsiCodes(stdout)).toBe('⛔️  Error: this chain is not supported!\n');
    }, 10000);

    conditionalTest('should display the legacy invalid mnemonic message after the thread banner', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'BTC', '-m', 'invalid mnemonic phrase', '-t', '1']);
      expect(exitCode).toBe(0);
      expect(stderr).toBe('');
      const lines = stripAnsiCodes(stdout).trimEnd().split('\n');
      expect(lines).toHaveLength(2);
      expect(lines[0]).toContain('Using only 1 thread');
      expect(lines[1]).toBe('⛔️  Error: mnemonic is not valid');
    }, 10000);
  });

  describe('Thread Information Display', () => {
    const conditionalTest = skipE2E ? it.skip : it;
    conditionalTest('should display thread information and one vanity progress line', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-m', GOLDEN_MNEMONIC_12, '-p', '985', '-t', '2']);
      expect(exitCode).toBe(0);
      expect(stderr).toBe('');
      const lines = stripAnsiCodes(stdout).trimEnd().split('\n');
      expect(lines[0]).toMatch(/threads? to generate a wallet/);
      expect(lines[1]).toContain('⏳  Generating wallet with "985" prefix');
      expect(lines.filter((line) => line.includes('⏳'))).toHaveLength(1);
    }, 30000);
  });

  describe('Format Information Display', () => {
    const conditionalTest = skipE2E ? it.skip : it;
    conditionalTest('should display format information for Bitcoin', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'BTC', '-f', 'bech32']);

      expect(exitCode).toBe(0);
      validateStderr(stderr);

      const output = stripAnsiCodes(stdout);
      
      // Check for format information
      expect(output).toContain('BTC (bech32) wallet:');
      expect(output).toContain('You can create different wallet formats');
      expect(output).toContain('-f flag');
    }, 15000);
  });

  describe('Contextual Information Display', () => {
    const conditionalTest = skipE2E ? it.skip : it;
    conditionalTest('should display chain-specific contextual information', async () => {
      const chainTests = [
        {
          chain: 'BTC',
          expectedInfo: 'different wallet formats',
          expectedApps: 'Trust Wallet'
        },
        {
          chain: 'ETH',
          expectedInfo: 'Ethereum, Base or any other L1/L2/L3 chain (EVM compatible)',
          expectedApps: 'Ledger, MetaMask, Phantom, Trust Wallet'
        }
      ];

      for (const test of chainTests) {
        const { stdout, stderr, exitCode } = await runCLICommand(['-c', test.chain]);

        expect(exitCode).toBe(0);
        // Allow warnings like TronWalletGenerator loading issues
        if (stderr.length > 0) {
          expect(stderr).toMatch(/Failed to load.*WalletGenerator/);
        }

        const output = stripAnsiCodes(stdout);
        
        // Check for chain-specific information
        expect(output).toContain(test.expectedInfo);
        expect(output).toContain(test.expectedApps);
        expect(output).toContain('💾  You can import this wallet');
        expect(output).toContain('🙏  Consider supporting this project');
      }
    }, 30000);
  });

  describe('Output Consistency', () => {
    const conditionalTest = skipE2E ? it.skip : it;
    conditionalTest('should maintain consistent emoji usage across different chains', async () => {
      const chains = ['BTC', 'ETH', 'SOL'];
      
      for (const chain of chains) {
        const { stdout, stderr, exitCode } = await runCLICommand(['-c', chain]);

        expect(exitCode).toBe(0);
        validateStderr(stderr);

        const output = stripAnsiCodes(stdout);
        
        // Check for consistent emoji usage
        expect(output).toContain('✨'); // Header
        expect(output).toContain('📄'); // Mnemonic
        expect(output).toContain('👛'); // Address
        expect(output).toContain('🔑'); // Private key
        expect(output).toMatch(/🆒|💾|\*️⃣/); // Chain or usage info
        expect(output).toContain('💾'); // Usage instructions
        expect(output).toContain('🙏'); // Donation info
      }
    }, 45000);

    conditionalTest('should maintain consistent structure across different output modes', async () => {
      const modes = [
        { args: ['-c', 'BTC'], description: 'basic' },
        { args: ['-c', 'BTC', '-q'], description: 'with QR' },
        { args: ['-c', 'BTC', '-n', '2'], description: 'multiple addresses' },
        { args: ['-c', 'BTC', '-f', 'legacy'], description: 'specific format' }
      ];

      for (const mode of modes) {
        const { stdout, stderr, exitCode } = await runCLICommand(mode.args);

        expect(exitCode).toBe(0);
        validateStderr(stderr);

        const output = stripAnsiCodes(stdout);
        
        // Check for consistent structure elements
        expect(output).toMatch(/✨.*Done!.*BTC.*wallet:/);
        expect(output).toContain('📄'); // Mnemonic should always be present
        expect(output).toContain('👛'); // Address should always be present
        expect(output).toContain('🔑'); // Private key should always be present
        expect(output).toContain('🙏  Consider supporting this project'); // Footer should always be present
      }
    }, 60000);
  });

  describe('Mnemonic Handling', () => {
    const conditionalTest = skipE2E ? it.skip : it;
    conditionalTest('should handle existing mnemonic input correctly', async () => {
      const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'BTC', '-m', testMnemonic]);

      expect(exitCode).toBe(0);
      // Allow warnings like TronWalletGenerator loading issues
      if (stderr.length > 0) {
        expect(stderr).toMatch(/Failed to load.*WalletGenerator/);
      }

      const output = stripAnsiCodes(stdout);
      
      // Check that the provided mnemonic is displayed
      expect(output).toContain(testMnemonic);
      expect(output).toMatch(/📄.*abandon abandon abandon/);
    }, 15000);
  });
});
