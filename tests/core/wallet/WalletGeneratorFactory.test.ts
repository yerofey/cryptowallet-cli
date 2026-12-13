/**
 * Tests for WalletGeneratorFactory
 */

import { WalletGeneratorFactory, DefaultGeneratorRegistry } from '../../../src/core/wallet/WalletGeneratorFactory.js';
import { BaseWalletGenerator } from '../../../src/core/wallet/BaseWalletGenerator.js';
import { ChainConfig } from '../../../src/types/chain.js';
import { WalletGenerationOptions } from '../../../src/types/wallet.js';

// Mock generator for testing
class MockWalletGenerator extends BaseWalletGenerator {
  public readonly chainId = 'MOCK';

  async generateWallet(options: WalletGenerationOptions) {
    return {
      addresses: [{
        index: 0,
        address: 'mock_address',
        privateKey: 'mock_private_key',
      }],
    };
  }

  protected async generateAddress(mnemonic: string, index: number) {
    return {
      address: `mock_address_${index}`,
      privateKey: `mock_private_key_${index}`,
    };
  }

  getSupportedFeatures(): string[] {
    return ['m', 'n', 'p', 's'];
  }
}

describe('WalletGeneratorFactory', () => {
  let factory: WalletGeneratorFactory;
  let mockConfig: ChainConfig;

  beforeEach(() => {
    factory = WalletGeneratorFactory.create();
    mockConfig = {
      title: 'Mock Chain',
      startsWith: 'mock',
      prefixTest: '[a-z]',
      flags: ['m', 'n', 'p', 's'],
    };
  });

  describe('Generator Registration', () => {
    it('should register a generator for a chain', () => {
      factory.registerGenerator('MOCK', MockWalletGenerator);
      expect(factory.isChainSupported('MOCK')).toBe(true);
    });

    it('should handle case-insensitive chain IDs', () => {
      factory.registerGenerator('mock', MockWalletGenerator);
      expect(factory.isChainSupported('MOCK')).toBe(true);
      expect(factory.isChainSupported('mock')).toBe(true);
    });

    it('should return supported chains', () => {
      factory.registerGenerator('MOCK1', MockWalletGenerator);
      factory.registerGenerator('MOCK2', MockWalletGenerator);
      
      const supportedChains = factory.getSupportedChains();
      expect(supportedChains).toContain('MOCK1');
      expect(supportedChains).toContain('MOCK2');
    });
  });

  describe('Generator Creation', () => {
    beforeEach(() => {
      factory.registerGenerator('MOCK', MockWalletGenerator);
    });

    it('should create a generator for a registered chain', () => {
      const generator = factory.createGenerator('MOCK', mockConfig);
      expect(generator).toBeInstanceOf(MockWalletGenerator);
      expect(generator.chainId).toBe('MOCK');
    });

    it('should throw error for unregistered chain', () => {
      expect(() => {
        factory.createGenerator('UNKNOWN', mockConfig);
      }).toThrow('No generator registered for chain: UNKNOWN');
    });

    it('should handle generator creation errors', () => {
      // Register a generator that throws during construction
      class FailingGenerator extends BaseWalletGenerator {
        public readonly chainId = 'FAIL';
        
        constructor(config: ChainConfig) {
          super(config);
          throw new Error('Construction failed');
        }

        async generateWallet() {
          return { addresses: [] };
        }

        protected async generateAddress() {
          return { address: '', privateKey: '' };
        }

        getSupportedFeatures() {
          return [];
        }
      }

      factory.registerGenerator('FAIL', FailingGenerator);
      
      expect(() => {
        factory.createGenerator('FAIL', mockConfig);
      }).toThrow('Failed to create generator for chain FAIL: Construction failed');
    });
  });

  describe('Capability Validation', () => {
    beforeEach(() => {
      factory.registerGenerator('MOCK', MockWalletGenerator);
    });

    it('should validate basic generation options', () => {
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
      };

      const validation = factory.validateGeneratorCapabilities('MOCK', options);
      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
      expect(validation.capabilities).toBeDefined();
    });

    it('should validate mnemonic support', () => {
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
        mnemonic: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
      };

      const validation = factory.validateGeneratorCapabilities('MOCK', options);
      expect(validation.isValid).toBe(true);
    });

    it('should validate multiple addresses support', () => {
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
        numberOfAddresses: 5,
      };

      const validation = factory.validateGeneratorCapabilities('MOCK', options);
      expect(validation.isValid).toBe(true);
    });

    it('should validate prefix support', () => {
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
        prefix: 'test',
      };

      const validation = factory.validateGeneratorCapabilities('MOCK', options);
      expect(validation.isValid).toBe(true);
    });

    it('should validate suffix support', () => {
      const options: WalletGenerationOptions = {
        chainId: 'MOCK',
        suffix: 'test',
      };

      const validation = factory.validateGeneratorCapabilities('MOCK', options);
      expect(validation.isValid).toBe(true);
    });

    it('should reject unsupported chain', () => {
      const options: WalletGenerationOptions = {
        chainId: 'UNKNOWN',
      };

      const validation = factory.validateGeneratorCapabilities('UNKNOWN', options);
      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('Chain UNKNOWN is not supported');
    });

    it('should validate format support', () => {
      // Create a generator with format support
      class FormatGenerator extends MockWalletGenerator {
        override getSupportedFeatures(): string[] {
          return ['m', 'n', 'p', 's', 'f'];
        }

        override getAvailableFormats(): string[] {
          return ['format1', 'format2'];
        }
      }

      factory.registerGenerator('FORMAT', FormatGenerator);

      const validOptions: WalletGenerationOptions = {
        chainId: 'FORMAT',
        format: 'format1',
      };

      const invalidOptions: WalletGenerationOptions = {
        chainId: 'FORMAT',
        format: 'invalid_format',
      };

      const validValidation = factory.validateGeneratorCapabilities('FORMAT', validOptions);
      expect(validValidation.isValid).toBe(true);

      const invalidValidation = factory.validateGeneratorCapabilities('FORMAT', invalidOptions);
      expect(invalidValidation.isValid).toBe(false);
      expect(invalidValidation.errors[0]).toContain('does not support format \'invalid_format\'');
    });
  });

  describe('Chain Capabilities', () => {
    beforeEach(() => {
      factory.registerGenerator('MOCK', MockWalletGenerator);
    });

    it('should return capabilities for supported chain', () => {
      const capabilities = factory.getChainCapabilities('MOCK');
      expect(capabilities).toBeDefined();
      expect(capabilities?.supportsMnemonic).toBe(true);
      expect(capabilities?.supportsMultipleAddresses).toBe(true);
      expect(capabilities?.supportsPrefix).toBe(true);
      expect(capabilities?.supportsSuffix).toBe(true);
    });

    it('should return null for unsupported chain', () => {
      const capabilities = factory.getChainCapabilities('UNKNOWN');
      expect(capabilities).toBeNull();
    });
  });

  describe('Static Methods', () => {
    it('should create factory with generators', () => {
      const generators = new Map([
        ['MOCK1', MockWalletGenerator],
        ['MOCK2', MockWalletGenerator],
      ]);

      const factory = WalletGeneratorFactory.createWithGenerators(generators);
      expect(factory.isChainSupported('MOCK1')).toBe(true);
      expect(factory.isChainSupported('MOCK2')).toBe(true);
    });

    it('should validate generator class', () => {
      const isValid = WalletGeneratorFactory.validateGeneratorClass(MockWalletGenerator);
      expect(isValid).toBe(true);
    });

    it('should reject invalid generator class', () => {
      class InvalidGenerator {
        // Missing required methods
      }

      const isValid = WalletGeneratorFactory.validateGeneratorClass(InvalidGenerator as any);
      expect(isValid).toBe(false);
    });
  });
});

describe('DefaultGeneratorRegistry', () => {
  let registry: DefaultGeneratorRegistry;

  beforeEach(() => {
    registry = new DefaultGeneratorRegistry();
  });

  it('should register and retrieve generators', () => {
    registry.register('MOCK', MockWalletGenerator);
    
    const GeneratorClass = registry.get('MOCK');
    expect(GeneratorClass).toBe(MockWalletGenerator);
  });

  it('should check if generator is registered', () => {
    expect(registry.has('MOCK')).toBe(false);
    
    registry.register('MOCK', MockWalletGenerator);
    expect(registry.has('MOCK')).toBe(true);
  });

  it('should return registered chains', () => {
    registry.register('MOCK1', MockWalletGenerator);
    registry.register('MOCK2', MockWalletGenerator);
    
    const chains = registry.getRegisteredChains();
    expect(chains).toContain('MOCK1');
    expect(chains).toContain('MOCK2');
  });

  it('should clear all generators', () => {
    registry.register('MOCK', MockWalletGenerator);
    expect(registry.has('MOCK')).toBe(true);
    
    registry.clear();
    expect(registry.has('MOCK')).toBe(false);
    expect(registry.getRegisteredChains()).toHaveLength(0);
  });
});