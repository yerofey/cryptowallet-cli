/**
 * Tests for validation utilities
 */

import {
  validateWalletGenerationOptions,
  validateConstraintCharacters,
  validateChainConfig,
  isValidMnemonicLength,
  validateAddressFormat,
  sanitizeInput,
  validateNumericInput,
} from '../../src/utils/validation.js';
import { ChainConfig } from '../../src/types/chain.js';
import { WalletGenerationOptions } from '../../src/types/wallet.js';

describe('Validation Utils', () => {
  const mockChainConfig: ChainConfig = {
    title: 'Test Chain',
    startsWith: '1|3|bc1',
    prefixTest: '(?![0OI])[1-9a-zA-Z]', // Bitcoin-like pattern that excludes 0, O, I
    flags: ['m', 'n', 'p', 's', 'f'],
    defaultFormat: 'legacy',
    formats: {
      legacy: {
        format: 'legacy',
        startsWith: '1',
        path: "m/44'/0'/0'",
        purpose: 44,
      },
      segwit: {
        format: 'segwit',
        startsWith: '3',
        path: "m/49'/0'/0'",
        purpose: 49,
      },
    },
  };

  describe('validateWalletGenerationOptions', () => {
    it('should validate correct options', () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        format: 'legacy',
        numberOfAddresses: 1,
      };

      const result = validateWalletGenerationOptions(options, mockChainConfig);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject missing chain ID', () => {
      const options = {
        chainId: '',
      } as WalletGenerationOptions;

      const result = validateWalletGenerationOptions(options, mockChainConfig);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Chain ID is required and must be a string');
    });

    it('should reject invalid format', () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        format: 'invalid',
      };

      const result = validateWalletGenerationOptions(options, mockChainConfig);
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain('Unsupported format: invalid');
    });

    it('should reject invalid mnemonic', () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        mnemonic: 'invalid mnemonic phrase',
      };

      const result = validateWalletGenerationOptions(options, mockChainConfig);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Invalid mnemonic phrase');
    });

    it('should reject invalid number of addresses', () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        numberOfAddresses: 0,
      };

      const result = validateWalletGenerationOptions(options, mockChainConfig);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Number of addresses must be a positive integer');
    });

    it('should reject prefix when not supported', () => {
      const chainConfigNoPrefix = { ...mockChainConfig, flags: ['m'] };
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        prefix: 'test',
      };

      const result = validateWalletGenerationOptions(options, chainConfigNoPrefix);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Prefix generation is not supported for this chain');
    });

    it('should reject suffix when not supported', () => {
      const chainConfigNoSuffix = { ...mockChainConfig, flags: ['m'] };
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        suffix: 'test',
      };

      const result = validateWalletGenerationOptions(options, chainConfigNoSuffix);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Suffix generation is not supported for this chain');
    });

    it('should warn about performance implications', () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        prefix: 'test',
        suffix: 'test',
      };

      const result = validateWalletGenerationOptions(options, mockChainConfig);
      expect(result.warnings).toContain('Using both prefix and suffix constraints will significantly increase generation time');
    });
  });

  describe('validateConstraintCharacters', () => {
    it('should validate correct constraint characters', () => {
      const result = validateConstraintCharacters('123abc', mockChainConfig);
      expect(result.isValid).toBe(true);
      expect(result.invalidChars).toHaveLength(0);
    });

    it('should reject invalid constraint characters', () => {
      const result = validateConstraintCharacters('0OI', mockChainConfig);
      expect(result.isValid).toBe(false);
      expect(result.invalidChars).toContain('0');
      expect(result.invalidChars).toContain('O');
      expect(result.invalidChars).toContain('I');
    });

    it('should handle empty constraint', () => {
      const result = validateConstraintCharacters('', mockChainConfig);
      expect(result.isValid).toBe(true);
      expect(result.invalidChars).toHaveLength(0);
    });
  });

  describe('validateChainConfig', () => {
    it('should validate correct chain config', () => {
      const result = validateChainConfig(mockChainConfig);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject missing required fields', () => {
      const invalidConfig = {
        startsWith: '1',
        prefixTest: '[a-z]',
        flags: [],
      };

      const result = validateChainConfig(invalidConfig as unknown as ChainConfig);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Chain title is required and must be a string');
    });

    it('should reject invalid regex in prefixTest', () => {
      const invalidConfig = {
        ...mockChainConfig,
        prefixTest: '[invalid regex',
      };

      const result = validateChainConfig(invalidConfig);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('prefixTest must be a valid regular expression');
    });

    it('should warn about unknown flags', () => {
      const configWithUnknownFlags = {
        ...mockChainConfig,
        flags: ['m', 'n', 'unknown'],
      };

      const result = validateChainConfig(configWithUnknownFlags);
      expect(result.warnings).toContain('Unknown flags: unknown');
    });

    it('should validate format configurations', () => {
      const configWithInvalidFormat = {
        ...mockChainConfig,
        formats: {
          invalid: {
            startsWith: '1',
            // missing required format field
          },
        },
      };

      const result = validateChainConfig(configWithInvalidFormat as unknown as ChainConfig);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Format invalid: format field is required and must be a string');
    });
  });

  describe('isValidMnemonicLength', () => {
    it('should validate correct mnemonic lengths', () => {
      expect(isValidMnemonicLength(12)).toBe(true);
      expect(isValidMnemonicLength(15)).toBe(true);
      expect(isValidMnemonicLength(18)).toBe(true);
      expect(isValidMnemonicLength(21)).toBe(true);
      expect(isValidMnemonicLength(24)).toBe(true);
    });

    it('should reject invalid mnemonic lengths', () => {
      expect(isValidMnemonicLength(11)).toBe(false);
      expect(isValidMnemonicLength(13)).toBe(false);
      expect(isValidMnemonicLength(25)).toBe(false);
    });
  });

  describe('validateAddressFormat', () => {
    it('should validate correct address formats', () => {
      expect(validateAddressFormat('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2', mockChainConfig)).toBe(true);
      expect(validateAddressFormat('3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy', mockChainConfig)).toBe(true);
      expect(validateAddressFormat('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4', mockChainConfig)).toBe(true);
    });

    it('should reject invalid address formats', () => {
      expect(validateAddressFormat('invalid', mockChainConfig)).toBe(false);
      expect(validateAddressFormat('', mockChainConfig)).toBe(false);
      expect(validateAddressFormat(null as any, mockChainConfig)).toBe(false);
    });
  });

  describe('sanitizeInput', () => {
    it('should sanitize input strings', () => {
      expect(sanitizeInput('  test  ')).toBe('test');
      expect(sanitizeInput('a'.repeat(2000), 100)).toBe('a'.repeat(100));
    });

    it('should handle invalid input', () => {
      expect(sanitizeInput(null as any)).toBe('');
      expect(sanitizeInput(undefined as any)).toBe('');
      expect(sanitizeInput(123 as any)).toBe('');
    });
  });

  describe('validateNumericInput', () => {
    it('should validate correct numeric input', () => {
      const result = validateNumericInput(5, 1, 10);
      expect(result.isValid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should reject non-numeric input', () => {
      const result = validateNumericInput('abc');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Value must be an integer');
    });

    it('should reject values outside range', () => {
      const resultTooLow = validateNumericInput(0, 1, 10);
      expect(resultTooLow.isValid).toBe(false);
      expect(resultTooLow.error).toBe('Value must be at least 1');

      const resultTooHigh = validateNumericInput(15, 1, 10);
      expect(resultTooHigh.isValid).toBe(false);
      expect(resultTooHigh.error).toBe('Value must be at most 10');
    });

    it('should reject null/undefined values', () => {
      const result = validateNumericInput(null);
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Value is required');
    });
  });
});