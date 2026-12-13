/**
 * Integration tests for WalletGenerationService
 */

import { WalletGenerationService } from '../../../src/core/wallet/WalletGenerationService.js';
import { ChainConfigService } from '../../../src/core/chain/ChainConfigService.js';
import { WalletGeneratorFactory } from '../../../src/core/wallet/WalletGeneratorFactory.js';
import { BaseWalletGenerator } from '../../../src/core/wallet/BaseWalletGenerator.js';
import { ChainConfig } from '../../../src/types/chain.js';
import { WalletGenerationOptions, ConstraintOptions } from '../../../src/types/wallet.js';

// Mock generator for integration testing
class IntegrationMockGenerator extends BaseWalletGenerator {
  public readonly chainId = 'MOCK';

  async generateWallet(options: WalletGenerationOptions) {
    const numberOfAddresses = options.numberOfAddresses || 1;
    const addresses = [];
    const mnemonic = options.mnemonic || this.generateMnemonic();
    const format = options.format || 'format1'; // Default format

    for (let i = 0; i < numberOfAddresses; i++) {
      const addressData = await this.generateAddress(
        mnemonic,
        i,
        format
      );
      
      addresses.push({
        index: i,
        address: addressData.address,
        privateKey: addressData.privateKey,
        publicKey: addressData.publicKey,
        xpubKey: addressData.xpubKey,
      });
    }

    return this.createWalletResult(
      addresses,
      mnemonic,
      format
    );
  }

  protected async generateAddress(mnemonic: string, index: number, format?: string) {
    // Simulate different address formats
    let addressPrefix = 'fmt1'; // Default format
    if (format === 'format2') {
      addressPrefix = 'fmt2';
    }

    return {
      address: `${addressPrefix}_${mnemonic.slice(0, 8)}_${index}`,
      privateKey: `private_${mnemonic.slice(0, 8)}_${index}`,
      publicKey: `public_${mnemonic.slice(0, 8)}_${index}`,
      xpubKey: `xpub_${mnemonic.slice(0, 8)}_${index}`,
    };
  }

  getSupportedFeatures(): string[] {
    return ['m', 'n', 'p', 's', 'f'];
  }

  override getAvailableFormats(): string[] {
    return ['format1', 'format2'];
  }
}

// Mock chain config service
class MockChainConfigService extends ChainConfigService {
  private mockConfigs: Map<string, ChainConfig> = new Map();

  constructor() {
    super();
    
    // Set up mock configurations
    this.mockConfigs.set('MOCK', {
      title: 'Mock Chain',
      startsWith: 'mock|fmt1|fmt2',
      prefixTest: '[a-z0-9]',
      flags: ['m', 'n', 'p', 's', 'f'],
      defaultFormat: 'format1',
      formats: {
        format1: {
          format: 'format1',
          startsWith: 'fmt1',
          prefixTest: '[a-z0-9]',
        },
        format2: {
          format: 'format2',
          startsWith: 'fmt2',
          prefixTest: '[a-z0-9]',
        },
      },
    });

    this.mockConfigs.set('UNSUPPORTED', {
      title: 'Unsupported Chain',
      startsWith: 'unsup',
      prefixTest: '[a-z]',
      flags: [],
    });
  }

  override async loadChainConfig(chainId: string): Promise<ChainConfig> {
    const config = this.mockConfigs.get(chainId);
    if (!config) {
      throw new Error(`Chain configuration not found: ${chainId}`);
    }
    return { ...config };
  }

  override async getAllSupportedChains(): Promise<string[]> {
    return Array.from(this.mockConfigs.keys());
  }

  override async validateChainSupport(chainId: string): Promise<boolean> {
    return this.mockConfigs.has(chainId);
  }
}

describe('WalletGenerationService Integration', () => {
  let service: WalletGenerationService;
  let chainConfigService: MockChainConfigService;
  let generatorFactory: WalletGeneratorFactory;

  beforeEach(() => {
    chainConfigService = new MockChainConfigService();
    generatorFactory = WalletGeneratorFactory.create();
    generatorFactory.registerGenerator('MOCK', IntegrationMockGenerator);
    
    service = new WalletGenerationService(chainConfigService, generatorFactory);
  });

  describe('Basic Wallet Generation', () => {
    it('should generate a basic wallet', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
      };

      const result = await service.generateWallet(options);
      
      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0].address).toMatch(/^fmt1_/);
      expect(result.addresses[0].privateKey).toBeDefined();
      expect(result.format).toBe('format1');
    });

    it('should generate wallet with custom mnemonic', async () => {
      const mnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
        mnemonic,
      };

      const result = await service.generateWallet(options);
      
      expect(result.error).toBeUndefined();
      expect(result.mnemonic).toBe(mnemonic);
      expect(result.addresses[0].address).toContain('abandon');
    });

    it('should generate multiple addresses', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
        numberOfAddresses: 3,
      };

      const result = await service.generateWallet(options);
      
      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(3);
      expect(result.addresses[0].index).toBe(0);
      expect(result.addresses[1].index).toBe(1);
      expect(result.addresses[2].index).toBe(2);
    });

    it('should generate wallet with specific format', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
        format: 'format2',
      };

      const result = await service.generateWallet(options);
      
      expect(result.error).toBeUndefined();
      expect(result.format).toBe('format2');
      expect(result.addresses[0].address).toMatch(/^fmt2_/);
    });
  });

  describe('Constraint-based Generation', () => {
    it('should generate wallet with prefix constraint', async () => {
      const options: ConstraintOptions = {
        chainId: 'MOCK',
        prefix: 'abc',
        maxAttempts: 100,
      };

      const result = await service.generateWithConstraints(options);
      
      if (result.found) {
        expect(result.wallet?.addresses[0].address).toMatch(/^fmt1_abc/);
        expect(result.attempts).toBeGreaterThan(0);
      } else {
        // If not found within attempts, that's also valid
        expect(result.attempts).toBe(100);
      }
    });

    it('should generate wallet with suffix constraint', async () => {
      const options: ConstraintOptions = {
        chainId: 'MOCK',
        suffix: '123',
        maxAttempts: 100,
      };

      const result = await service.generateWithConstraints(options);
      
      if (result.found) {
        expect(result.wallet?.addresses[0].address).toMatch(/123$/);
        expect(result.attempts).toBeGreaterThan(0);
      } else {
        expect(result.attempts).toBe(100);
      }
    });

    it('should handle case-sensitive prefix matching', async () => {
      const options: ConstraintOptions = {
        chainId: 'MOCK',
        prefix: 'ABC',
        prefixIsCaseSensitive: true,
        maxAttempts: 50,
      };

      const result = await service.generateWithConstraints(options);
      
      if (result.found) {
        expect(result.wallet?.addresses[0].address).toMatch(/^fmt1_ABC/);
      }
    });

    it('should handle both prefix and suffix constraints', async () => {
      const options: ConstraintOptions = {
        chainId: 'MOCK',
        prefix: 'a',
        suffix: '1',
        maxAttempts: 200,
      };

      const result = await service.generateWithConstraints(options);
      
      if (result.found) {
        expect(result.wallet?.addresses[0].address).toMatch(/^fmt1_a/);
        expect(result.wallet?.addresses[0].address).toMatch(/1$/);
      }
    });
  });

  describe('Error Handling', () => {
    it('should handle unsupported chain', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'UNKNOWN',
      };

      const result = await service.generateWallet(options);
      
      expect(result.error).toMatch(/not supported|not found/i);
      expect(result.addresses).toHaveLength(0);
    });

    it('should handle invalid format', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
        format: 'invalid_format',
      };

      const result = await service.generateWallet(options);
      
      expect(result.error).toContain('Format \'invalid_format\' not available');
      expect(result.addresses).toHaveLength(0);
    });

    it('should handle unsupported features', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'UNSUPPORTED',
        prefix: 'test',
      };

      const result = await service.generateWallet(options);
      
      expect(result.error).toBeDefined();
      expect(result.addresses).toHaveLength(0);
    });
  });

  describe('Service Methods', () => {
    it('should validate mnemonic', async () => {
      const validMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      const invalidMnemonic = 'invalid mnemonic phrase';

      const validResult = await service.validateMnemonic(validMnemonic, 'MOCK');
      const invalidResult = await service.validateMnemonic(invalidMnemonic, 'MOCK');

      expect(validResult).toBe(true);
      expect(invalidResult).toBe(false);
    });

    it('should get supported chains', async () => {
      const chains = await service.getSupportedChains();
      expect(chains).toContain('MOCK');
      expect(chains).toContain('UNSUPPORTED');
    });

    it('should get chain info', async () => {
      const chainInfo = await service.getChainInfo('MOCK');
      expect(chainInfo.title).toBe('Mock Chain');
      expect(chainInfo.flags).toContain('m');
    });

    it('should check chain support', async () => {
      const supportedResult = await service.isChainSupported('MOCK');
      const unsupportedResult = await service.isChainSupported('UNKNOWN');

      expect(supportedResult).toBe(true);
      expect(unsupportedResult).toBe(false);
    });

    it('should get available formats', async () => {
      const formats = await service.getAvailableFormats('MOCK');
      expect(formats).toContain('format1');
      expect(formats).toContain('format2');
    });

    it('should get generator capabilities', async () => {
      const capabilities = await service.getGeneratorCapabilities('MOCK');
      
      expect(capabilities.supportsMnemonic).toBe(true);
      expect(capabilities.supportsMultipleAddresses).toBe(true);
      expect(capabilities.supportsPrefix).toBe(true);
      expect(capabilities.supportsSuffix).toBe(true);
      expect(capabilities.supportsFormats).toBe(true);
      expect(capabilities.availableFormats).toContain('format1');
      expect(capabilities.availableFormats).toContain('format2');
    });

    it('should validate generation options', async () => {
      const validOptions: WalletGenerationOptions = {
        chainId: 'MOCK',
        format: 'format1',
        numberOfAddresses: 2,
      };

      const invalidOptions: WalletGenerationOptions = {
        chainId: 'MOCK',
        format: 'invalid_format',
      };

      const validResult = await service.validateGenerationOptions(validOptions);
      const invalidResult = await service.validateGenerationOptions(invalidOptions);

      expect(validResult.isValid).toBe(true);
      expect(validResult.errors).toHaveLength(0);

      expect(invalidResult.isValid).toBe(false);
      expect(invalidResult.errors.length).toBeGreaterThan(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle zero addresses request', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
        numberOfAddresses: 0,
      };

      const result = await service.generateWallet(options);
      expect(result.addresses).toHaveLength(0);
    });

    it('should handle empty prefix/suffix', async () => {
      const options: ConstraintOptions = {
        chainId: 'MOCK',
        prefix: '',
        suffix: '',
        maxAttempts: 10,
      };

      const result = await service.generateWithConstraints(options);
      expect(result.found).toBe(true);
      expect(result.attempts).toBe(1);
    });

    it('should handle constraint generation timeout', async () => {
      const options: ConstraintOptions = {
        chainId: 'MOCK',
        prefix: 'zzz', // Use a valid but unlikely prefix
        maxAttempts: 5,
      };

      const result = await service.generateWithConstraints(options);
      expect(result.found).toBe(false);
      expect(result.attempts).toBeGreaterThanOrEqual(5);
      expect(result.wallet?.error).toContain('Could not generate address matching constraints');
    });
  });
});