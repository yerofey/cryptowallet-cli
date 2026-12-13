/**
 * Complete CLI functionality validation tests
 * This test suite validates all requirements for task 10:
 * - End-to-end tests for all supported chains with proper output display
 * - CLI with various options (QR codes, different formats, thread counts)
 * - Case-insensitive chain names across all commands
 * - All wallet details displayed properly for each blockchain type
 * - Output formatting matches original JavaScript implementation exactly
 */

import { readdirSync } from 'node:fs';
import { runCli, stripAnsi as stripAnsiCodes } from '../helpers/cli-runner.js';
import { GOLDEN_MNEMONIC_12 } from '../fixtures/golden-mnemonic.js';

const runCLICommand = (args: string[], timeout?: number) => runCli(args, { timeout });

function getAllSupportedChains(): string[] {
  const chainsDir = new URL('../../src/chains', import.meta.url);
  return readdirSync(chainsDir).filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -5));
}

// Helper function to validate stderr (allow warnings)
const validateStderr = (stderr: string): void => {
  if (stderr.length > 0) {
    // Allow warnings like TronWalletGenerator loading issues
    expect(stderr).toMatch(/Failed to load.*WalletGenerator/);
  }
};

// Helper function to validate wallet output format
const validateWalletOutput = (output: string, chainId: string): void => {
  const cleanOutput = stripAnsiCodes(output);
  
  // Check for required elements (Requirements 1.1-1.5)
  expect(cleanOutput).toMatch(/✨.*Done!.*wallet:/); // Header
  expect(cleanOutput).toContain('📄'); // Mnemonic emoji
  expect(cleanOutput).toContain('👛'); // Address emoji
  expect(cleanOutput).toContain('🔑'); // Private key emoji
  expect(cleanOutput).toMatch(/🆒|💾|\*️⃣/); // Chain, format, or usage info
  expect(cleanOutput).toContain('💾'); // Usage instructions emoji
  expect(cleanOutput).toContain('🙏'); // Donation info emoji
  
  // Check for actual wallet data
  expect(cleanOutput).toMatch(/📄\s+[a-z\s]+/); // Mnemonic words
  expect(cleanOutput).toMatch(/👛\s+[A-Za-z0-9]+/); // Address
  expect(cleanOutput).toMatch(/🔑\s+[A-Za-z0-9]+/); // Private key
  
  // Check for contextual information (Requirements 4.1-4.5)
  expect(cleanOutput).toContain('You can import this wallet');
  expect(cleanOutput).toContain('Consider supporting this project');
};

describe('Complete CLI Functionality Validation', () => {
  const skipE2E = process.env['SKIP_E2E_TESTS'] === 'true';
  const supportedChains = getAllSupportedChains();

  beforeAll(() => {
    if (skipE2E) {
      console.log('Skipping E2E validation tests (SKIP_E2E_TESTS=true)');
    }
  });

  describe('End-to-end tests for all supported chains with proper output display', () => {
    // Test a representative sample of chains to ensure coverage
    const testChains = ['BTC', 'ETH', 'ADA', 'SOL', 'XRP', 'LTC'];
    const conditionalTest = skipE2E ? it.skip : it;
    
    testChains.forEach(chainId => {
      conditionalTest(`should generate ${chainId} wallet with complete output display`, async () => {
        const { stdout, stderr, exitCode } = await runCLICommand(['-c', chainId]);

        expect(exitCode).toBe(0);
        validateStderr(stderr);
        
        validateWalletOutput(stdout, chainId);
        
        const cleanOutput = stripAnsiCodes(stdout);
        
        // Chain-specific validations
        switch (chainId) {
          case 'BTC':
            expect(cleanOutput).toMatch(/BTC(?: \(.*?\))? wallet:/);
            expect(cleanOutput).toMatch(/👛\s+(bc1|1|3)[A-Za-z0-9]+/); // Bitcoin address patterns
            break;
          case 'ETH':
            expect(cleanOutput).toMatch(/ETH(?: \(.*?\))? wallet:/);
            expect(cleanOutput).toMatch(/👛\s+0x[a-fA-F0-9]{40}/); // Ethereum address pattern
            expect(cleanOutput).toContain('EVM compatible');
            break;
          case 'ADA':
            expect(cleanOutput).toMatch(/ADA(?: \(.*?\))? wallet:/);
            expect(cleanOutput).toMatch(/👛\s+addr1[a-z0-9]+/); // Cardano address pattern
            break;
          case 'SOL':
            expect(cleanOutput).toMatch(/SOL(?: \(.*?\))? wallet:/);
            expect(cleanOutput).toMatch(/👛\s+[A-Za-z0-9]{32,44}/); // Solana address pattern
            break;
          case 'XRP':
            expect(cleanOutput).toMatch(/XRP(?: \(.*?\))? wallet:/);
            expect(cleanOutput).toMatch(/👛\s+r[A-Za-z0-9]+/); // Ripple address pattern
            break;
          case 'LTC':
            expect(cleanOutput).toMatch(/LTC(?: \(.*?\))? wallet:/);
            expect(cleanOutput).toMatch(/👛\s+(ltc1|L|M)[A-Za-z0-9]+/); // Litecoin address patterns
            break;
        }
      }, 20000);
    });

    for (const chainId of supportedChains) {
      conditionalTest(`should generate a wallet for listed chain ${chainId}`, async () => {
        const { stdout, stderr, exitCode } = await runCLICommand(['-c', chainId, '-t', '1']);
        expect(exitCode).toBe(0);
        expect(stderr).toBe('');
        expect(stdout).toContain('👛');
      }, 20000);
    }
  });

  describe('CLI with various options (QR codes, different formats, thread counts)', () => {
    const conditionalTest = skipE2E ? it.skip : it;
    conditionalTest('should display QR codes when requested', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'BTC', '-q']);

      expect(exitCode).toBe(0);
      validateStderr(stderr);

      const cleanOutput = stripAnsiCodes(stdout);
      expect(cleanOutput).toMatch(/📷|QR code/i);
    }, 20000);

    conditionalTest('should handle different Bitcoin formats', async () => {
      const formats = ['bech32', 'legacy', 'segwit'];
      
      for (const format of formats) {
        const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'BTC', '-f', format]);

        expect(exitCode).toBe(0);
        validateStderr(stderr);

        const cleanOutput = stripAnsiCodes(stdout);
        expect(cleanOutput).toContain(`BTC (${format}) wallet:`);
        
        // Validate format-specific address patterns
        switch (format) {
          case 'bech32':
            expect(cleanOutput).toMatch(/👛\s+bc1[a-z0-9]+/);
            break;
          case 'legacy':
            expect(cleanOutput).toMatch(/👛\s+1[A-Za-z0-9]+/);
            break;
          case 'segwit':
            expect(cleanOutput).toMatch(/👛\s+3[A-Za-z0-9]+/);
            break;
        }
      }
    }, 45000);

    conditionalTest('should print vanity progress before the expected wallet', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-m', GOLDEN_MNEMONIC_12, '-p', '985', '-t', '2']);
      expect(exitCode).toBe(0);
      expect(stderr).toBe('');
      expect(stdout).toMatch(/Using[^\n]*thread/);
      expect(stdout).toContain('Generating wallet with "985" prefix');
      expect(stdout).toContain('👛  0x9858');
    }, 30000);

    conditionalTest('should generate multiple addresses', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'BTC', '-n', '3']);

      expect(exitCode).toBe(0);
      expect(stderr).toBe('');

      const cleanOutput = stripAnsiCodes(stdout);
      
      // Should contain multiple address entries
      expect((cleanOutput.match(/👛/g) ?? []).length).toBe(3);
      
      // Count Bitcoin addresses
      const addressMatches = cleanOutput.match(/bc1[a-z0-9]+/g);
      expect(addressMatches).toHaveLength(3);
    }, 25000);

    conditionalTest('should handle custom mnemonic input', async () => {
      const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'BTC', '-m', testMnemonic]);

      expect(exitCode).toBe(0);
      expect(stderr).toBe('');

      const cleanOutput = stripAnsiCodes(stdout);
      expect(cleanOutput).toContain(testMnemonic);
    }, 20000);
  });

  describe('Case-insensitive chain names across all commands', () => {
    const caseTestChains = [
      { input: 'btc', expected: 'BTC' },
      { input: 'BTC', expected: 'BTC' },
      { input: 'Btc', expected: 'BTC' },
      { input: 'eth', expected: 'ETH' },
      { input: 'ETH', expected: 'ETH' },
      { input: 'ethereum', expected: 'ETH' },
      { input: 'bitcoin', expected: 'BTC' }
    ];
    const conditionalTest = skipE2E ? it.skip : it;

    caseTestChains.forEach(({ input, expected }) => {
      conditionalTest(`should handle case-insensitive chain name: ${input}`, async () => {
        const { stdout, stderr, exitCode } = await runCLICommand(['-c', input]);

        expect(exitCode).toBe(0);
        validateStderr(stderr);

        const cleanOutput = stripAnsiCodes(stdout);
        expect(cleanOutput).toContain(expected);
        
        // Should not contain the lowercase input in the output
        if (input !== expected) {
          expect(cleanOutput).not.toContain(`${input} wallet:`);
        }
      }, 20000);
    });

    conditionalTest('should report unsupported tickers on stdout', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'BT']);
      expect(exitCode).toBe(1);
      expect(stderr).toBe('');
      expect(stripAnsiCodes(stdout)).toBe('⛔️  Error: this chain is not supported!\n');
    }, 10000);
  });

  describe('All wallet details displayed properly for each blockchain type', () => {
    const blockchainTypes = [
      {
        chain: 'BTC',
        type: 'Bitcoin-like',
        expectedElements: ['mnemonic', 'address', 'privateKey', 'formats']
      },
      {
        chain: 'ETH',
        type: 'EVM',
        expectedElements: ['mnemonic', 'address', 'privateKey', 'evmCompatibility']
      },
      {
        chain: 'SOL',
        type: 'Standalone',
        expectedElements: ['mnemonic', 'address', 'privateKey']
      }
    ];
    const conditionalTest = skipE2E ? it.skip : it;

    blockchainTypes.forEach(({ chain, type, expectedElements }) => {
      conditionalTest(`should display all required elements for ${type} blockchain (${chain})`, async () => {
        const { stdout, stderr, exitCode } = await runCLICommand(['-c', chain]);

        expect(exitCode).toBe(0);
        validateStderr(stderr);

        const cleanOutput = stripAnsiCodes(stdout);
        
        // Common elements for all blockchain types
        expect(cleanOutput).toMatch(/✨.*Done!.*wallet:/);
        expect(cleanOutput).toMatch(/📄\s+[a-z\s]+/); // Mnemonic
        expect(cleanOutput).toMatch(/👛\s+[A-Za-z0-9]+/); // Address
        expect(cleanOutput).toMatch(/🔑\s+[A-Za-z0-9]+/); // Private key
        expect(cleanOutput).toContain('You can import this wallet');
        expect(cleanOutput).toContain('Consider supporting this project');
        
        // Type-specific validations
        if (expectedElements.includes('formats') && chain === 'BTC') {
          // Bitcoin should show format information
          expect(cleanOutput).toContain('different wallet formats');
        }
        
        if (expectedElements.includes('evmCompatibility') && chain === 'ETH') {
          // Ethereum should show EVM compatibility
          expect(cleanOutput).toContain('EVM compatible');
        }
      }, 20000);
    });
  });

  describe('Output formatting matches original JavaScript implementation exactly', () => {
    const conditionalTest = skipE2E ? it.skip : it;
    conditionalTest('should maintain consistent emoji usage', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'BTC']);

      expect(exitCode).toBe(0);
      // Allow warnings in stderr (like TronWalletGenerator loading issues)
      if (stderr.length > 0) {
        expect(stderr).toMatch(/Failed to load.*WalletGenerator/);
      }

      const cleanOutput = stripAnsiCodes(stdout);
      
      // Check for exact emoji patterns from original implementation
      expect(cleanOutput).toContain('✨  Done!'); // Header with sparkles
      expect(cleanOutput).toMatch(/📄\s+/); // Mnemonic with page emoji
      expect(cleanOutput).toMatch(/👛\s+/); // Address with wallet emoji
      expect(cleanOutput).toMatch(/🔑\s+/); // Private key with key emoji
      expect(cleanOutput).toContain('You can'); // Chain or usage info
      expect(cleanOutput).toContain('💾  You can import'); // Usage with floppy disk
      expect(cleanOutput).toContain('🙏  Consider supporting'); // Donation with prayer hands
    }, 20000);

    conditionalTest('should maintain consistent structure and spacing', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'ETH']);

      expect(exitCode).toBe(0);
      expect(stderr).toBe('');

      const cleanOutput = stripAnsiCodes(stdout);
      const lines = cleanOutput.split('\n').filter(line => line.trim());
      
      // Check for expected structure
      expect(lines[0]).toMatch(/Using[^\n]*thread/);
      expect(lines[1]).toMatch(/✨.*Done!.*ETH.*wallet:/);
      
      // Find mnemonic line
      const mnemonicLineIndex = lines.findIndex(line => line.includes('📄'));
      expect(mnemonicLineIndex).toBeGreaterThan(-1);
      
      // Find address line
      const addressLineIndex = lines.findIndex(line => line.includes('👛'));
      expect(addressLineIndex).toBeGreaterThan(mnemonicLineIndex);
      
      // Find private key line
      const privateKeyLineIndex = lines.findIndex(line => line.includes('🔑'));
      expect(privateKeyLineIndex).toBeGreaterThan(addressLineIndex);
      
      // Find donation line (should be near the end)
      const donationLineIndex = lines.findIndex(line => line.includes('🙏'));
      expect(donationLineIndex).toBeGreaterThan(privateKeyLineIndex);
    }, 20000);

    conditionalTest('should format unsupported chain errors consistently', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'INVALID_CHAIN']);
      expect(exitCode).toBe(1);
      expect(stderr).toBe('');
      expect(stripAnsiCodes(stdout)).toBe('⛔️  Error: this chain is not supported!\n');
    }, 15000);

    conditionalTest('should format multiple addresses consistently', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-c', 'BTC', '-n', '2']);

      expect(exitCode).toBe(0);
      validateStderr(stderr);

      const cleanOutput = stripAnsiCodes(stdout);
      
      // Check for consistent address numbering
      expect((cleanOutput.match(/👛/g) ?? []).length).toBe(2);
      
      // Each address should have its own private key
      const privateKeyMatches = cleanOutput.match(/🔑\s+[A-Za-z0-9]+/g);
      
      expect(privateKeyMatches!.length).toBeGreaterThanOrEqual(2);
    }, 25000);
  });

  describe('Integration with all CLI commands', () => {
    const conditionalTest = skipE2E ? it.skip : it;
    conditionalTest('should work with list command', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['--list']);

      expect(exitCode).toBe(0);
      expect(stderr).toBe('');

      const cleanOutput = stripAnsiCodes(stdout);
      expect(cleanOutput.toLowerCase()).toContain('supported');
      
      // Should contain major chains
      expect(cleanOutput).toContain('BTC');
      expect(cleanOutput).toContain('ETH');
    }, 15000);

    conditionalTest('should work with mnemonic command', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['-m']);

      expect(exitCode).toBe(0);
      expect(stderr).toBe('');

      const cleanOutput = stripAnsiCodes(stdout);
      expect(cleanOutput).toContain('Done!');
      expect(cleanOutput).toContain('mnemonic');
    }, 15000);

    conditionalTest('should work with version command', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['--version']);

      expect(exitCode).toBe(0);
      expect(stderr).toBe('');

      const cleanOutput = stripAnsiCodes(stdout);
      expect(cleanOutput).toMatch(/\d+\.\d+\.\d+/); // Version pattern
    }, 15000);

    conditionalTest('should work with donate command', async () => {
      const { stdout, stderr, exitCode } = await runCLICommand(['--donate']);

      expect(exitCode).toBe(0);
      expect(stderr).toBe('');

      const cleanOutput = stripAnsiCodes(stdout);
      expect(cleanOutput).toContain('donation');
    }, 15000);
  });
});