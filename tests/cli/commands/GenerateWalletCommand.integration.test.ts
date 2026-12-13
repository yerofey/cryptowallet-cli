/**
 * Integration tests for GenerateWalletCommand with OutputService
 * Tests the complete CLI command execution with proper output display
 */

import { GenerateWalletCommand } from '../../../src/cli/commands/GenerateWalletCommand.js';
import { ChainConfigService } from '../../../src/core/chain/ChainConfigService.js';
import { WalletGenerationService } from '../../../src/core/wallet/WalletGenerationService.js';
import { OutputServiceImpl } from '../../../src/core/services/OutputService.js';
import { createDefaultWalletGeneratorFactory } from '../../../src/core/wallet/WalletGeneratorFactory.js';
import { GOLDEN_MNEMONIC_12 } from '../../fixtures/golden-mnemonic.js';
import type { ParsedCliOptions } from '../../../src/types/cli.js';

describe('GenerateWalletCommand Integration Tests', () => {
  let command: GenerateWalletCommand;
  let chainService: ChainConfigService;
  let walletService: WalletGenerationService;
  let outputService: OutputServiceImpl;
  let consoleSpy: ReturnType<typeof jest.spyOn>;
  let consoleErrorSpy: ReturnType<typeof jest.spyOn>;
  let consoleOutput: string[];
  let consoleErrorOutput: string[];

  beforeEach(async () => {
    // Create real services for integration testing
    chainService = new ChainConfigService();
    const generatorFactory = await createDefaultWalletGeneratorFactory();
    walletService = new WalletGenerationService(chainService, generatorFactory);
    outputService = new OutputServiceImpl();
    
    command = new GenerateWalletCommand(walletService, chainService, outputService);

    // Capture console output
    consoleOutput = [];
    consoleErrorOutput = [];
    consoleSpy = jest.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
      consoleOutput.push(args.map(String).join(' '));
    });
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      consoleErrorOutput.push(args.map(String).join(' '));
    });
  });

  // Helper function to strip ANSI color codes from output
  const stripAnsiCodes = (text: string): string => {
    return text.replace(/\u001b\[[0-9;]*m/g, '');
  };

  afterEach(() => {
    if (consoleSpy) {
      consoleSpy.mockRestore();
    }
    if (consoleErrorSpy) {
      consoleErrorSpy.mockRestore();
    }
  });

  describe('Wallet Generation with Output Display', () => {
    it('should generate BTC wallet and display complete output', async () => {
      const options: ParsedCliOptions = {
        chain: 'BTC',
        filename: 'cw-output.csv',
        format: '',
        geek: false,
        mnemonic: GOLDEN_MNEMONIC_12,
        number: 1,
        output: undefined,
        prefix: '',
        prefixIsCaseSensitive: false,
        suffix: '',
        suffixIsCaseSensitive: false,
        copy: false,
        qr: false,
        threads: undefined,
      };

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      
      // Verify output contains expected elements
      const fullOutput = stripAnsiCodes(consoleOutput.join('\n'));
      expect(fullOutput).toContain('✨  Done! Here is your brand new BTC (bech32)');
      expect(fullOutput).toContain('wallet:');
      expect(fullOutput).toContain('📄'); // Mnemonic emoji
      expect(fullOutput).toContain('👛'); // Address emoji
      expect(fullOutput).toContain('🔑'); // Private key emoji
      expect(fullOutput).toMatch(/\*️⃣|🆒/); // Format or chain info
      expect(fullOutput).toContain('💾'); // Usage instructions
      expect(fullOutput).toContain('🙏'); // Donation info
    });

    it('should generate ETH wallet with QR code display', async () => {
      const options: ParsedCliOptions = {
        chain: 'ETH',
        filename: 'cw-output.csv',
        format: '',
        geek: false,
        mnemonic: GOLDEN_MNEMONIC_12,
        number: 1,
        output: undefined,
        prefix: '',
        prefixIsCaseSensitive: false,
        suffix: '',
        suffixIsCaseSensitive: false,
        copy: false,
        qr: true,
        threads: undefined,
      };

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      
      // Verify output contains QR code elements
      const fullOutput = stripAnsiCodes(consoleOutput.join('\n'));
      expect(fullOutput).toContain('✨  Done! Here is your brand new ETH wallet:');
      expect(fullOutput).toMatch(/📷|QR/i);
    });

    it('should handle case-insensitive chain names', async () => {
      const options: ParsedCliOptions = {
        chain: 'btc', // lowercase
        filename: 'cw-output.csv',
        format: '',
        geek: false,
        mnemonic: GOLDEN_MNEMONIC_12,
        number: 1,
        output: undefined,
        prefix: '',
        prefixIsCaseSensitive: false,
        suffix: '',
        suffixIsCaseSensitive: false,
        copy: false,
        qr: false,
        threads: undefined,
      };

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      
      // Verify output shows canonical chain name
      const fullOutput = stripAnsiCodes(consoleOutput.join('\n'));
      expect(fullOutput).toContain('BTC (bech32)');
      expect(fullOutput).toContain('wallet:');
    });

    it('should display thread information for vanity generation', async () => {
      const options: ParsedCliOptions = {
        chain: 'BTC',
        filename: 'cw-output.csv',
        format: '',
        geek: false,
        mnemonic: GOLDEN_MNEMONIC_12,
        number: 1,
        output: undefined,
        prefix: 'cr8',
        prefixIsCaseSensitive: false,
        suffix: '',
        suffixIsCaseSensitive: false,
        copy: false,
        qr: false,
        threads: 2,
      };

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      
      // Verify thread information is displayed
      const fullOutput = stripAnsiCodes(consoleOutput.join('\n'));
      expect(fullOutput).toMatch(/Using (?:only 1 thread|2\/\d+ threads) to generate a wallet/);
    });

    it('should display format information for Bitcoin', async () => {
      const options: ParsedCliOptions = {
        chain: 'BTC',
        filename: 'cw-output.csv',
        format: 'bech32',
        geek: false,
        mnemonic: GOLDEN_MNEMONIC_12,
        number: 1,
        output: undefined,
        prefix: '',
        prefixIsCaseSensitive: false,
        suffix: '',
        suffixIsCaseSensitive: false,
        copy: false,
        qr: false,
        threads: undefined,
      };

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      
      // Verify format information is displayed
      const fullOutput = stripAnsiCodes(consoleOutput.join('\n'));
      expect(fullOutput).toContain('BTC (bech32) wallet:');
      expect(fullOutput).toContain('You can create different wallet formats:'); // Format info emoji
    });

    it('should generate multiple addresses', async () => {
      const options: ParsedCliOptions = {
        chain: 'BTC',
        filename: 'cw-output.csv',
        format: '',
        geek: false,
        mnemonic: GOLDEN_MNEMONIC_12,
        number: 3,
        output: undefined,
        prefix: '',
        prefixIsCaseSensitive: false,
        suffix: '',
        suffixIsCaseSensitive: false,
        copy: false,
        qr: false,
        threads: undefined,
      };

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data?.['addresses']).toHaveLength(3);
      
      // Verify multiple addresses are displayed
      const fullOutput = stripAnsiCodes(consoleOutput.join('\n'));
      expect((fullOutput.match(/👛/g) ?? []).length).toBe(3);
    });

    it('should handle wallet generation errors gracefully', async () => {
      const options: ParsedCliOptions = {
        chain: 'INVALID_CHAIN',
        filename: 'cw-output.csv',
        format: '',
        geek: false,
        mnemonic: GOLDEN_MNEMONIC_12,
        number: 1,
        output: undefined,
        prefix: '',
        prefixIsCaseSensitive: false,
        suffix: '',
        suffixIsCaseSensitive: false,
        copy: false,
        qr: false,
        threads: undefined,
      };

      const result = await command.execute(options);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error).toContain('not supported');
    });

    it('should display EVM chain information correctly', async () => {
      const options: ParsedCliOptions = {
        chain: 'ETH',
        filename: 'cw-output.csv',
        format: '',
        geek: false,
        mnemonic: GOLDEN_MNEMONIC_12,
        number: 1,
        output: undefined,
        prefix: '',
        prefixIsCaseSensitive: false,
        suffix: '',
        suffixIsCaseSensitive: false,
        copy: false,
        qr: false,
        threads: undefined,
      };

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      
      // Verify EVM-specific information is displayed
      const fullOutput = stripAnsiCodes(consoleOutput.join('\n'));
      expect(fullOutput).toContain('🆒  You can use this wallet for Ethereum, Base or any other L1/L2/L3 chain (EVM compatible)');
    });

    it('should handle existing mnemonic input', async () => {
      const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      
      const options: ParsedCliOptions = {
        chain: 'BTC',
        filename: 'cw-output.csv',
        format: '',
        geek: false,
        mnemonic: testMnemonic,
        number: 1,
        output: undefined,
        prefix: '',
        prefixIsCaseSensitive: false,
        suffix: '',
        suffixIsCaseSensitive: false,
        copy: false,
        qr: false,
        threads: undefined,
      };

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data?.['mnemonic']).toBe(testMnemonic);
      
      // Verify the provided mnemonic is displayed
      const fullOutput = stripAnsiCodes(consoleOutput.join('\n'));
      expect(fullOutput).toContain(testMnemonic);
    });
  });

  describe('Error Handling', () => {
    it('should display chain not supported error with suggestions', async () => {
      const options: ParsedCliOptions = {
        chain: 'UNKNOWN',
        filename: 'cw-output.csv',
        format: '',
        geek: false,
        mnemonic: GOLDEN_MNEMONIC_12,
        number: 1,
        output: undefined,
        prefix: '',
        prefixIsCaseSensitive: false,
        suffix: '',
        suffixIsCaseSensitive: false,
        copy: false,
        qr: false,
        threads: undefined,
      };

      const result = await command.execute(options);

      expect(result.success).toBe(false);
      expect(result.error).toContain('not supported');
    });

    it('should handle invalid mnemonic gracefully', async () => {
      const options: ParsedCliOptions = {
        chain: 'BTC',
        filename: 'cw-output.csv',
        format: '',
        geek: false,
        mnemonic: 'invalid mnemonic phrase',
        number: 1,
        output: undefined,
        prefix: '',
        prefixIsCaseSensitive: false,
        suffix: '',
        suffixIsCaseSensitive: false,
        copy: false,
        qr: false,
        threads: undefined,
      };

      const result = await command.execute(options);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('Output Formatting', () => {
    it('should format output consistently with original JavaScript version', async () => {
      const options: ParsedCliOptions = {
        chain: 'BTC',
        filename: 'cw-output.csv',
        format: '',
        geek: false,
        mnemonic: GOLDEN_MNEMONIC_12,
        number: 1,
        output: undefined,
        prefix: '',
        prefixIsCaseSensitive: false,
        suffix: '',
        suffixIsCaseSensitive: false,
        copy: false,
        qr: false,
        threads: undefined,
      };

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      
      const fullOutput = stripAnsiCodes(consoleOutput.join('\n'));
      
      // Check for expected emoji and formatting patterns
      expect(fullOutput).toMatch(/✨.*Done!.*BTC.*wallet:/);
      expect(fullOutput).toMatch(/📄.*[a-z\s]+/); // Mnemonic pattern
      expect(fullOutput).toMatch(/👛.*bc1[a-z0-9]+/); // Bitcoin address pattern
      expect(fullOutput).toMatch(/🔑.*[A-Za-z0-9]+/); // Private key pattern
      expect(fullOutput).toContain('You can create different wallet formats');
      expect(fullOutput).toContain('💾  You can import this wallet');
      expect(fullOutput).toContain('🙏  Consider supporting this project');
    });

    it('should display contextual information for different chains', async () => {
      const chains = ['BTC', 'ETH', 'SOL'];
      
      for (const chain of chains) {
        consoleOutput = []; // Reset output for each chain
        
        const options: ParsedCliOptions = {
          chain,
          filename: 'cw-output.csv',
          format: '',
          geek: false,
          mnemonic: GOLDEN_MNEMONIC_12,
          number: 1,
          output: undefined,
          prefix: '',
          prefixIsCaseSensitive: false,
          suffix: '',
          suffixIsCaseSensitive: false,
          copy: false,
          qr: false,
          threads: undefined,
        };

        const result = await command.execute(options);

        expect(result.success).toBe(true);
        
        const fullOutput = stripAnsiCodes(consoleOutput.join('\n'));
        expect(fullOutput).toContain(`brand new ${chain}`);
        expect(fullOutput).toContain('wallet:');
        expect(fullOutput).toMatch(/🆒|💾|\*️⃣/); // Chain or usage info
        expect(fullOutput).toContain('💾'); // Usage instructions emoji
      }
    });
  });
});
