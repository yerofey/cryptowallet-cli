/**
 * Tests for BaseWalletGenerator
 */

import { BaseWalletGenerator } from '../../../src/core/wallet/BaseWalletGenerator.js';
import { ChainConfig } from '../../../src/types/chain.js';
import { WalletGenerationOptions, WalletResult } from '../../../src/types/wallet.js';

// Mock implementation for testing
class MockWalletGenerator extends BaseWalletGenerator {
  public readonly chainId = 'MOCK';

  async generateWallet(options: WalletGenerationOptions): Promise<WalletResult> {
    const validation = this.validateOptions(options);
    if (!validation.isValid) {
      return {
        addresses: [],
        error: validation.error,
      };
    }

    const mnemonic = options.mnemonic || this.generateMnemonic();
    const numberOfAddresses = options.numberOfAddresses || 1;
    const addresses = [];

    for (let i = 0; i < numberOfAddresses; i++) {
      const addressData = await this.generateAddress(mnemonic, i, options.format);
      addresses.push({
        index: i,
        ...addressData,
      });
    }

    return this.createWalletResult(addresses, mnemonic, options.format);
  }

  protected async generateAddress(mnemonic: string, index: number, format?: string) {
    // Mock address generation
    const addressPrefix = format === 'segwit' ? '3' : '1';
    return {
      address: `${addressPrefix}MockAddress${index}`,
      privateKey: `MockPrivateKey${index}`,
      publicKey: `MockPublicKey${index}`,
    };
  }

  getSupportedFeatures(): string[] {
    return this.chainConfig.flags;
  }
}

describe('BaseWalletGenerator', () => {
  let generator: MockWalletGenerator;
  let chainConfig: ChainConfig;

  beforeEach(() => {
    chainConfig = {
      title: 'Mock Chain',
      startsWith: '1|3',
      prefixTest: '[123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz]',
      flags: ['m', 'n', 'p', 's', 'f'],
      defaultFormat: 'legacy',
      formats: {
        legacy: {
          format: 'legacy',
          startsWith: '1',
        },
        segwit: {
          format: 'segwit',
          startsWith: '3',
        },
      },
    };
    generator = new MockWalletGenerator(chainConfig);
  });

  describe('constructor', () => {
    it('should initialize with chain config', () => {
      expect(generator.getChainConfig()).toEqual(chainConfig);
      expect(generator.getChainId()).toBe('MOCK');
    });
  });

  describe('validateMnemonic', () => {
    it('should validate correct mnemonic', () => {
      const validMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      expect(generator.validateMnemonic(validMnemonic)).toBe(true);
    });

    it('should reject invalid mnemonic', () => {
      expect(generator.validateMnemonic('invalid mnemonic')).toBe(false);
    });
  });

  describe('supportsFormat', () => {
    it('should support configured formats', () => {
      expect(generator.supportsFormat('legacy')).toBe(true);
      expect(generator.supportsFormat('segwit')).toBe(true);
    });

    it('should reject unsupported formats', () => {
      expect(generator.supportsFormat('unsupported')).toBe(false);
    });

    it('should support default format when no format specified', () => {
      expect(generator.supportsFormat('')).toBe(true); // Empty string means no format specified
      expect(generator.supportsFormat(undefined)).toBe(true); // undefined should use default
    });
  });

  describe('getAvailableFormats', () => {
    it('should return available formats', () => {
      const formats = generator.getAvailableFormats();
      expect(formats).toContain('legacy');
      expect(formats).toContain('segwit');
    });

    it('should return default format when no formats configured', () => {
      const configWithoutFormats = { ...chainConfig };
      delete configWithoutFormats.formats;
      const gen = new MockWalletGenerator(configWithoutFormats);
      
      expect(gen.getAvailableFormats()).toEqual(['legacy']);
    });
  });

  describe('getCapabilities', () => {
    it('should return correct capabilities', () => {
      const capabilities = generator.getCapabilities();
      
      expect(capabilities.supportsMnemonic).toBe(true);
      expect(capabilities.supportsMultipleAddresses).toBe(true);
      expect(capabilities.supportsPrefix).toBe(true);
      expect(capabilities.supportsSuffix).toBe(true);
      expect(capabilities.supportsFormats).toBe(true);
      expect(capabilities.availableFormats).toEqual(['legacy', 'segwit']);
      expect(capabilities.supportedMnemonicLengths).toEqual([12, 15, 18, 21, 24]);
    });
  });

  describe('validateOptions', () => {
    it('should validate correct options', () => {
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
        format: 'legacy',
        numberOfAddresses: 1,
      };

      const result = generator['validateOptions'](options);
      expect(result.isValid).toBe(true);
    });

    it('should reject wrong chain ID', () => {
      const options: WalletGenerationOptions = {
        chainId: 'WRONG',
      };

      const result = generator['validateOptions'](options);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Chain ID mismatch');
    });

    it('should reject unsupported format', () => {
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
        format: 'unsupported',
      };

      const result = generator['validateOptions'](options);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Unsupported format');
    });
  });

  describe('matchesPrefix', () => {
    it('should match correct prefix', () => {
      expect(generator['matchesPrefix']('1TestAddress', 'Test')).toBe(true);
      expect(generator['matchesPrefix']('3TestAddress', 'Test')).toBe(true);
    });

    it('should handle case sensitivity', () => {
      expect(generator['matchesPrefix']('1TestAddress', 'test', false)).toBe(true);
      expect(generator['matchesPrefix']('1TestAddress', 'test', true)).toBe(false);
    });

    it('should return true for empty prefix', () => {
      expect(generator['matchesPrefix']('1TestAddress', '')).toBe(true);
    });
  });

  describe('matchesSuffix', () => {
    it('should match correct suffix', () => {
      expect(generator['matchesSuffix']('AddressTest', 'Test')).toBe(true);
    });

    it('should handle case sensitivity', () => {
      expect(generator['matchesSuffix']('AddressTest', 'test', false)).toBe(true);
      expect(generator['matchesSuffix']('AddressTest', 'test', true)).toBe(false);
    });

    it('should return true for empty suffix', () => {
      expect(generator['matchesSuffix']('AddressTest', '')).toBe(true);
    });
  });

  describe('validateConstraint', () => {
    it('should validate correct constraint characters', () => {
      const result = generator['validateConstraint']('123abc');
      expect(result.isValid).toBe(true);
      expect(result.invalidChars).toHaveLength(0);
    });

    it('should reject invalid constraint characters', () => {
      const result = generator['validateConstraint']('0OIl');
      expect(result.isValid).toBe(false);
      expect(result.invalidChars.length).toBeGreaterThan(0);
    });
  });

  describe('generateWallet', () => {
    it('should generate wallet with single address', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
      };

      const result = await generator.generateWallet(options);
      
      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0].address).toBe('1MockAddress0');
      expect(result.addresses[0].privateKey).toBe('MockPrivateKey0');
      expect(result.mnemonic).toBeDefined();
    });

    it('should generate wallet with multiple addresses', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
        numberOfAddresses: 3,
      };

      const result = await generator.generateWallet(options);
      
      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(3);
      expect(result.addresses[0].index).toBe(0);
      expect(result.addresses[1].index).toBe(1);
      expect(result.addresses[2].index).toBe(2);
    });

    it('should use provided mnemonic', async () => {
      const mnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
        mnemonic,
      };

      const result = await generator.generateWallet(options);
      
      expect(result.error).toBeUndefined();
      expect(result.mnemonic).toBe(mnemonic);
    });

    it('should use specified format', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
        format: 'segwit',
      };

      const result = await generator.generateWallet(options);
      
      expect(result.error).toBeUndefined();
      expect(result.format).toBe('segwit');
      expect(result.addresses[0].address).toBe('3MockAddress0');
    });

    it('should return error for invalid options', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'WRONG',
      };

      const result = await generator.generateWallet(options);
      
      expect(result.error).toBeDefined();
      expect(result.addresses).toHaveLength(0);
    });
  });

  describe('createWalletResult', () => {
    it('should create wallet result with metadata', () => {
      const addresses = [{
        index: 0,
        address: '1TestAddress',
        privateKey: 'TestPrivateKey',
      }];

      const result = generator['createWalletResult'](addresses, 'test mnemonic', 'legacy');
      
      expect(result.addresses).toEqual(addresses);
      expect(result.mnemonic).toBe('test mnemonic');
      expect(result.format).toBe('legacy');
    });

    it('should include chain metadata', () => {
      const chainConfigWithMeta = {
        ...chainConfig,
        tested: false,
        beta: true,
      };
      const genWithMeta = new MockWalletGenerator(chainConfigWithMeta);
      
      const addresses = [{
        index: 0,
        address: '1TestAddress',
        privateKey: 'TestPrivateKey',
      }];

      const result = genWithMeta['createWalletResult'](addresses);
      
      expect(result.tested).toBe(false);
      expect(result.beta).toBe(true);
    });
  });
});