/**
 * Unit tests for Bitcoin wallet generator
 */

import { BitcoinWalletGenerator } from '../../../../src/core/wallet/generators/BitcoinWalletGenerator.js';
import { ChainConfig } from '../../../../src/types/chain.js';
import { WalletGenerationOptions } from '../../../../src/types/wallet.js';

describe('BitcoinWalletGenerator', () => {
  let generator: BitcoinWalletGenerator;
  let chainConfig: ChainConfig;

  beforeEach(() => {
    chainConfig = {
      title: 'Bitcoin',
      defaultFormat: 'bech32',
      startsWith: '1|3|bc1q|bc1p',
      prefixTest: '(?![0OI])[1-9a-zA-Z]|[0-9a-z]',
      flags: ['f', 'g', 'm', 'n', 'p', 's'],
      formats: {
        bech32: {
          format: 'bech32',
          startsWith: 'bc1q',
          prefixTest: '[0-9a-z]',
          rareSymbols: '[0-9]',
          path: 'm/84\'/0',
          purpose: 84,
          apps: ['trustwallet'],
          flags: ['f', 'g', 'm', 'n', 'p', 's']
        },
        legacy: {
          format: 'legacy',
          startsWith: '1',
          prefixTest: '(?![0OI])[1-9a-zA-Z]',
          rareSymbols: '[1-9]',
          path: 'm/44\'/0',
          purpose: 44,
          flags: ['f', 'g', 'm', 'n', 'p', 's']
        },
        segwit: {
          format: 'segwit',
          startsWith: '3',
          prefixTest: '(?![0OI])[1-9a-zA-Z]',
          rareSymbols: '[1-9]',
          path: 'm/49\'/0',
          purpose: 49,
          flags: ['f', 'g', 'm', 'n', 'p', 's']
        },
        taproot: {
          format: 'taproot',
          startsWith: 'bc1p',
          prefixTest: '[0-9a-z]',
          rareSymbols: '[0-9]',
          path: 'm/86\'/0',
          purpose: 86,
          flags: ['f', 'g', 'm', 'n', 'p', 's']
        }
      }
    };

    generator = new BitcoinWalletGenerator(chainConfig);
  });

  describe('constructor', () => {
    it('should initialize with correct chain ID', () => {
      expect(generator.chainId).toBe('BTC');
    });

    it('should store chain configuration', () => {
      expect(generator.getChainConfig()).toEqual(chainConfig);
    });
  });

  describe('getSupportedFeatures', () => {
    it('should return all Bitcoin supported features', () => {
      const features = generator.getSupportedFeatures();
      expect(features).toEqual(['m', 'n', 'p', 's', 'f', 'g']);
    });
  });

  describe('getAvailableFormats', () => {
    it('should return all available Bitcoin formats', () => {
      const formats = generator.getAvailableFormats();
      expect(formats).toEqual(['bech32', 'legacy', 'segwit', 'taproot']);
    });
  });

  describe('supportsFormat', () => {
    it('should support all defined formats', () => {
      expect(generator.supportsFormat('bech32')).toBe(true);
      expect(generator.supportsFormat('legacy')).toBe(true);
      expect(generator.supportsFormat('segwit')).toBe(true);
      expect(generator.supportsFormat('taproot')).toBe(true);
    });

    it('should not support undefined formats', () => {
      expect(generator.supportsFormat('invalid')).toBe(false);
    });

    it('should support undefined format (uses default)', () => {
      expect(generator.supportsFormat()).toBe(true);
    });
  });

  describe('validateMnemonic', () => {
    it('should validate correct mnemonic phrases', () => {
      const validMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      expect(generator.validateMnemonic(validMnemonic)).toBe(true);
    });

    it('should reject invalid mnemonic phrases', () => {
      expect(generator.validateMnemonic('invalid mnemonic phrase')).toBe(false);
      expect(generator.validateMnemonic('')).toBe(false);
    });
  });

  describe('generateWallet', () => {
    const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';

    it('should generate wallet with default bech32 format', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        mnemonic: testMnemonic,
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0].address).toMatch(/^bc1q/);
      expect(result.addresses[0].privateKey).toBeDefined();
      expect(result.addresses[0]?.xpubKey).toBeUndefined();
      expect(result.privateExtendedKey).toBeDefined();
      expect(result.format).toBe('bech32');
      expect(result.mnemonic).toBe(testMnemonic);
    });

    it('should generate legacy format wallet', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        format: 'legacy',
        mnemonic: testMnemonic,
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0].address).toMatch(/^1/);
      expect(result.addresses[0].privateKey).toBeDefined();
      expect(result.addresses[0]?.xpubKey).toBeUndefined();
      expect(result.privateExtendedKey).toBeDefined();
      expect(result.format).toBe('legacy');
    });

    it('should generate segwit format wallet', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        format: 'segwit',
        mnemonic: testMnemonic,
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0].address).toMatch(/^3/);
      expect(result.addresses[0].privateKey).toBeDefined();
      expect(result.addresses[0]?.xpubKey).toBeUndefined();
      expect(result.privateExtendedKey).toBeDefined();
      expect(result.format).toBe('segwit');
    });

    it('should generate taproot format wallet', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        format: 'taproot',
        mnemonic: testMnemonic,
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0].address).toMatch(/^bc1p/);
      expect(result.addresses[0].privateKey).toBeDefined();
      expect(result.addresses[0]?.xpubKey).toBeUndefined();
      expect(result.privateExtendedKey).toBeDefined();
      expect(result.format).toBe('taproot');
    });

    it('should generate multiple addresses', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        mnemonic: testMnemonic,
        numberOfAddresses: 3,
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(3);
      
      // Check that addresses are different
      const addresses = result.addresses.map(addr => addr.address);
      expect(new Set(addresses).size).toBe(3);
      
      // Check that all addresses start with bc1q (bech32)
      addresses.forEach(addr => {
        expect(addr).toMatch(/^bc1q/);
      });
    });

    it('should generate wallet without provided mnemonic', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(1);
      expect(result.mnemonic).toBeDefined();
      expect(result.mnemonic!.split(' ')).toHaveLength(12); // Default mnemonic length
      expect(generator.validateMnemonic(result.mnemonic!)).toBe(true);
    });

    it('should handle invalid chain ID', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'ETH', // Wrong chain ID
        mnemonic: testMnemonic,
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeDefined();
      expect(result.error).toContain('Chain ID mismatch');
      expect(result.addresses).toHaveLength(0);
    });

    it('should handle invalid format', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        format: 'invalid',
        mnemonic: testMnemonic,
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeDefined();
      expect(result.error).toContain('Unsupported format');
      expect(result.addresses).toHaveLength(0);
    });

    it('should handle invalid mnemonic', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        mnemonic: 'invalid mnemonic phrase',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeDefined();
      expect(result.error).toContain('Invalid mnemonic');
      expect(result.addresses).toHaveLength(0);
    });
  });

  describe('address generation consistency', () => {
    const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';

    it('should generate consistent addresses for same mnemonic and index', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        mnemonic: testMnemonic,
        format: 'bech32',
      };

      const result1 = await generator.generateWallet(options);
      const result2 = await generator.generateWallet(options);

      expect(result1.addresses[0].address).toBe(result2.addresses[0].address);
      expect(result1.addresses[0].privateKey).toBe(result2.addresses[0].privateKey);
      expect(result1.addresses[0].publicKey).toBe(result2.addresses[0].publicKey);
    });

    it('should generate different addresses for different formats', async () => {
      const baseOptions: WalletGenerationOptions = {
        chainId: 'BTC',
        mnemonic: testMnemonic,
      };

      const bech32Result = await generator.generateWallet({ ...baseOptions, format: 'bech32' });
      const legacyResult = await generator.generateWallet({ ...baseOptions, format: 'legacy' });
      const segwitResult = await generator.generateWallet({ ...baseOptions, format: 'segwit' });
      const taprootResult = await generator.generateWallet({ ...baseOptions, format: 'taproot' });

      const addresses = [
        bech32Result.addresses[0].address,
        legacyResult.addresses[0].address,
        segwitResult.addresses[0].address,
        taprootResult.addresses[0].address,
      ];

      // All addresses should be different
      expect(new Set(addresses).size).toBe(4);
      
      // Check format-specific prefixes
      expect(bech32Result.addresses[0].address).toMatch(/^bc1q/);
      expect(legacyResult.addresses[0].address).toMatch(/^1/);
      expect(segwitResult.addresses[0].address).toMatch(/^3/);
      expect(taprootResult.addresses[0].address).toMatch(/^bc1p/);
    });
  });

  describe('derivation path handling', () => {
    const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';

    it('should use correct derivation paths for each format', async () => {
      // This test verifies that different formats use different derivation paths
      // by checking that they generate different addresses from the same mnemonic
      
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        mnemonic: testMnemonic,
        numberOfAddresses: 2,
      };

      const bech32Result = await generator.generateWallet({ ...options, format: 'bech32' });
      const legacyResult = await generator.generateWallet({ ...options, format: 'legacy' });

      // Different formats should generate different addresses even with same mnemonic
      expect(bech32Result.addresses[0].address).not.toBe(legacyResult.addresses[0].address);
      expect(bech32Result.addresses[1].address).not.toBe(legacyResult.addresses[1].address);
      
      // But within the same format, addresses should be sequential
      expect(bech32Result.addresses[0].address).not.toBe(bech32Result.addresses[1].address);
      expect(legacyResult.addresses[0].address).not.toBe(legacyResult.addresses[1].address);
    });
  });

  describe('error handling', () => {
    it('should handle empty mnemonic by generating a new one', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        mnemonic: '', // Empty mnemonic should generate a new one
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(1);
      expect(result.mnemonic).toBeDefined();
      expect(result.mnemonic!.split(' ')).toHaveLength(12);
    });

    it('should handle unsupported format gracefully', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        format: 'nonexistent',
        mnemonic: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeDefined();
      expect(result.error).toContain('Unsupported format');
      expect(result.addresses).toHaveLength(0);
    });
  });

  describe('capabilities', () => {
    it('should return correct capabilities', () => {
      const capabilities = generator.getCapabilities();

      expect(capabilities.supportsMnemonic).toBe(true);
      expect(capabilities.supportsMultipleAddresses).toBe(true);
      expect(capabilities.supportsPrefix).toBe(true);
      expect(capabilities.supportsSuffix).toBe(true);
      expect(capabilities.supportsFormats).toBe(true);
      expect(capabilities.availableFormats).toEqual(['bech32', 'legacy', 'segwit', 'taproot']);
      expect(capabilities.supportedMnemonicLengths).toEqual([12, 15, 18, 21, 24]);
    });
  });
});