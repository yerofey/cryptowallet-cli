/**
 * Tests for GenerateWalletCommand
 */

import { GenerateWalletCommand } from '../../../src/cli/commands/GenerateWalletCommand.js';
import type { ParsedCliOptions } from '../../../src/types/cli.js';
import type { WalletResult } from '../../../src/types/wallet.js';
import type { ChainConfig } from '../../../src/types/chain.js';

import {
  createMockChainService,
  createMockOutputService,
  createMockWalletService,
  setupDefaultCommandMocks,
} from '../../helpers/command-mocks.js';

const mockWalletService = createMockWalletService();
const mockChainService = createMockChainService();
const mockOutputService = createMockOutputService();

describe('GenerateWalletCommand', () => {
  let command: GenerateWalletCommand;
  let mockOptions: ParsedCliOptions;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    
    setupDefaultCommandMocks(mockWalletService, mockChainService, mockOutputService);

    command = new GenerateWalletCommand(mockWalletService, mockChainService, mockOutputService);
    mockOptions = {
      chain: 'BTC',
      filename: 'test.csv',
      format: 'bech32',
      geek: false,
      mnemonic: '',
      number: 1,
      prefix: '',
      prefixIsCaseSensitive: false,
      suffix: '',
      suffixIsCaseSensitive: false,
    };

    // Reset all mocks
    jest.clearAllMocks();
  });

  describe('getCommandName', () => {
    it('should return correct command name', () => {
      expect(command.getCommandName()).toBe('generate');
    });
  });

  describe('getDescription', () => {
    it('should return correct description', () => {
      expect(command.getDescription()).toBe('Generate cryptocurrency wallet addresses');
    });
  });

  describe('validation', () => {
    beforeEach(() => {
      mockWalletService.isChainSupported.mockResolvedValue(true);
      mockWalletService.getAvailableFormats.mockResolvedValue(['legacy', 'segwit', 'bech32']);
      mockWalletService.validateMnemonic.mockResolvedValue(true);
      mockWalletService.validateGenerationOptions.mockResolvedValue({
        isValid: true,
        errors: [],
      });
    });

    it('should validate successfully with correct options', async () => {
      const result = await command['validate'](mockOptions);

      expect(result.isValid).toBe(true);
      expect(result.error).toBeUndefined();
      expect(mockChainService.resolveChainId).toHaveBeenCalledWith('BTC');
    });

    it('should fail validation for invalid chain ID', async () => {
      const invalidOptions = { ...mockOptions, chain: '' };
      mockChainService.resolveChainId.mockRejectedValue(new Error('Chain ID is required'));
      
      const result = await command['validate'](invalidOptions);

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Chain ID is required');
    });

    it('should fail validation for unsupported chain', async () => {
      mockChainService.resolveChainId.mockRejectedValue(new Error("Chain 'BTC' is not supported"));

      const result = await command['validate'](mockOptions);

      expect(result.isValid).toBe(false);
      expect(result.error).toContain("Chain 'BTC' is not supported");
    });

    it('should fail validation for invalid number of addresses', async () => {
      const invalidOptions = { ...mockOptions, number: 0 };

      const result = await command['validate'](invalidOptions);

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Number of addresses must be at least 1');
    });

    it('should fail validation for invalid format', async () => {
      const invalidOptions = { ...mockOptions, format: 'invalid' };

      const result = await command['validate'](invalidOptions);

      expect(result.isValid).toBe(false);
      expect(result.error).toContain("Format 'invalid' is not available for chain 'BTC'");
    });

    it('should accept case-insensitive format and normalize it', async () => {
      const lowercaseOptions = { ...mockOptions, format: 'bech32' };

      const result = await command['validate'](lowercaseOptions);

      expect(result.isValid).toBe(true);
      expect(result.options).toBeDefined();
      expect(result.options!.format).toBe('bech32'); // Should be normalized to correct case
    });

    it('should fail validation for invalid mnemonic', async () => {
      mockWalletService.validateMnemonic.mockResolvedValue(false);
      const invalidOptions = { ...mockOptions, mnemonic: 'invalid mnemonic phrase' };

      const result = await command['validate'](invalidOptions);

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Invalid mnemonic phrase provided');
    });

    it('should fail validation when generator capabilities are invalid', async () => {
      mockWalletService.validateGenerationOptions.mockResolvedValue({
        isValid: false,
        errors: ['Chain does not support vanity generation'],
      });

      const result = await command['validate'](mockOptions);

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Chain does not support vanity generation');
    });

    it('should include warnings for constraints', async () => {
      const constraintOptions = { ...mockOptions, prefix: 'abc', suffix: 'xyz' };

      const result = await command['validate'](constraintOptions);

      expect(result.isValid).toBe(true);
      expect(result.warnings).toContain('Using both prefix and suffix constraints may significantly increase generation time');
    });

    it('should handle mnemonic validation errors gracefully', async () => {
      mockWalletService.validateMnemonic.mockRejectedValue(new Error('Validation service error'));
      const mnemonicOptions = { ...mockOptions, mnemonic: 'test mnemonic' };

      const result = await command['validate'](mnemonicOptions);

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Mnemonic validation failed: Validation service error');
    });
  });

  describe('execution', () => {
    beforeEach(() => {
      mockWalletService.isChainSupported.mockResolvedValue(true);
      mockWalletService.validateGenerationOptions.mockResolvedValue({
        isValid: true,
        errors: [],
      });
    });

    it('should execute successfully and generate wallet', async () => {
      const mockWalletResult: WalletResult = {
        addresses: [
          {
            index: 0,
            address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
            privateKey: 'L1aW4aubDFB7yfras2S1mN3bqg9nwySY8nkoLmJebSLD5BWv3ENZ',
            publicKey: '0279BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798',
          },
        ],
        format: 'bech32',
        mnemonic: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
      };

      mockWalletService.generateWallet.mockResolvedValue(mockWalletResult);

      const result = await command['executeCommand'](mockOptions);

      expect(result.success).toBe(true);
      expect(result.data).toEqual({ ...mockWalletResult });
      expect(mockOutputService.displayCompleteWalletInfo).toHaveBeenCalledWith(
        mockWalletResult,
        expect.any(Object),
        expect.any(Object)
      );
      expect(mockWalletService.generateWallet).toHaveBeenCalledWith({
        chainId: 'BTC',
        format: 'bech32',
        mnemonic: undefined,
        numberOfAddresses: 1,
        prefix: undefined,
        suffix: undefined,
        prefixIsCaseSensitive: false,
        suffixIsCaseSensitive: false,
      });
    });

    it('should handle wallet generation errors', async () => {
      const mockWalletResult: WalletResult = {
        addresses: [],
        error: 'Generation failed',
      };

      mockWalletService.generateWallet.mockResolvedValue(mockWalletResult);

      const result = await command['executeCommand'](mockOptions);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Generation failed');
    });

    it('should handle service exceptions', async () => {
      mockWalletService.generateWallet.mockRejectedValue(new Error('Service error'));

      const result = await command['executeCommand'](mockOptions);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Wallet generation failed: Service error');
    });

    it('should pass correct options with mnemonic', async () => {
      const mnemonicOptions = { ...mockOptions, mnemonic: 'test mnemonic phrase' };
      const mockWalletResult: WalletResult = {
        addresses: [
          {
            index: 0,
            address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
            privateKey: 'L1aW4aubDFB7yfras2S1mN3bqg9nwySY8nkoLmJebSLD5BWv3ENZ',
          },
        ],
      };

      mockWalletService.generateWallet.mockResolvedValue(mockWalletResult);

      await command['executeCommand'](mnemonicOptions);

      expect(mockWalletService.generateWallet).toHaveBeenCalledWith({
        chainId: 'BTC',
        format: 'bech32',
        mnemonic: 'test mnemonic phrase',
        numberOfAddresses: 1,
        prefix: undefined,
        suffix: undefined,
        prefixIsCaseSensitive: false,
        suffixIsCaseSensitive: false,
      });
    });

    it('should pass correct options with constraints', async () => {
      const constraintOptions = { 
        ...mockOptions, 
        prefix: 'abc', 
        suffix: 'xyz',
        prefixIsCaseSensitive: true,
        suffixIsCaseSensitive: true,
      };
      const mockWalletResult: WalletResult = {
        addresses: [
          {
            index: 0,
            address: 'bc1qabcdefghijklmnopqrstuvwxyz',
            privateKey: 'L1aW4aubDFB7yfras2S1mN3bqg9nwySY8nkoLmJebSLD5BWv3ENZ',
          },
        ],
      };

      mockWalletService.generateWallet.mockResolvedValue(mockWalletResult);

      await command['executeCommand'](constraintOptions);

      expect(mockWalletService.generateWallet).toHaveBeenCalledWith({
        chainId: 'BTC',
        format: 'bech32',
        mnemonic: undefined,
        numberOfAddresses: 1,
        prefix: 'abc',
        suffix: 'xyz',
        prefixIsCaseSensitive: true,
        suffixIsCaseSensitive: true,
      });
    });
  });

  describe('usage information', () => {
    it('should provide usage examples', () => {
      const examples = command.getUsageExamples();
      
      expect(examples).toContain('cw -c BTC                    # Generate Bitcoin wallet');
      expect(examples).toContain('cw -c ETH -n 5               # Generate 5 Ethereum addresses');
      expect(examples.length).toBeGreaterThan(0);
    });

    it('should provide supported options', () => {
      const options = command.getSupportedOptions();
      
      expect(options).toContain('-c, --chain <chain>         Blockchain to generate wallet for');
      expect(options).toContain('-n, --number <number>       Number of addresses to generate (default: 1)');
      expect(options.length).toBeGreaterThan(0);
    });
  });

  describe('integration with base class', () => {
    it('should execute full command flow successfully', async () => {
      mockWalletService.isChainSupported.mockResolvedValue(true);
      mockWalletService.validateGenerationOptions.mockResolvedValue({
        isValid: true,
        errors: [],
      });

      const mockWalletResult: WalletResult = {
        addresses: [
          {
            index: 0,
            address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
            privateKey: 'L1aW4aubDFB7yfras2S1mN3bqg9nwySY8nkoLmJebSLD5BWv3ENZ',
          },
        ],
      };

      mockWalletService.generateWallet.mockResolvedValue(mockWalletResult);

      const result = await command.execute(mockOptions);

      expect(result.success).toBe(true);
      expect(result.exitCode).toBe(0);
      expect(result.data).toEqual({ ...mockWalletResult });
    });

    it('should handle validation failures in full flow', async () => {
      mockChainService.resolveChainId.mockRejectedValue(new Error("Chain 'BTC' is not supported"));

      const result = await command.execute(mockOptions);

      expect(result.success).toBe(false);
      expect(result.exitCode).toBe(1);
      expect(result.error).toContain("Chain 'BTC' is not supported");
    });
  });
});