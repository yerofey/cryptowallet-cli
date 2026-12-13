/**
 * Unit tests for EVMWalletGenerator
 */

import bip39 from 'bip39';
import { EVMWalletGenerator } from '../../../../src/core/wallet/generators/EVMWalletGenerator.js';
import { ChainConfig } from '../../../../src/types/chain.js';
import { WalletGenerationOptions } from '../../../../src/types/wallet.js';
import { GOLDEN_MNEMONIC_12 } from '../../../fixtures/golden-mnemonic.js';

describe('EVMWalletGenerator', () => {
  let generator: EVMWalletGenerator;
  let mockChainConfig: ChainConfig;

  beforeEach(() => {
    mockChainConfig = {
      title: 'Ethereum',
      network: 'EVM',
      startsWith: '0x',
      prefixTest: '[0-9a-fA-F]',
      apps: ['metamask', 'trustwallet'],
      flags: ['m', 'p', 's'],
    };
    generator = new EVMWalletGenerator(mockChainConfig, 'ETH');
  });

  describe('constructor', () => {
    it('should initialize with correct chain ID', () => {
      expect(generator.chainId).toBe('ETH');
      expect(generator.getChainId()).toBe('ETH');
    });

    it('should initialize with custom chain ID', () => {
      const customGenerator = new EVMWalletGenerator(mockChainConfig, 'BNB');
      expect(customGenerator.chainId).toBe('BNB');
    });

    it('should store chain configuration', () => {
      const config = generator.getChainConfig();
      expect(config.title).toBe('Ethereum');
      expect(config.network).toBe('EVM');
      expect(config.startsWith).toBe('0x');
    });
  });

  describe('generateWallet', () => {
    it('should generate a valid EVM wallet with default options', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'ETH',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(1);
      expect(result.mnemonic).toBeDefined();
      expect(result.mnemonic?.split(' ')).toHaveLength(12);

      const address = result.addresses[0];
      expect(address.index).toBe(0);
      expect(address.address).toMatch(/^0x[0-9a-fA-F]{40}$/);
      expect(address.privateKey).toMatch(/^[0-9a-fA-F]{64}$/);
      expect(address.show).toBe(true);
    });

    it('should restore the legacy single-address wallet from the public BIP39 fixture', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'ETH',
        mnemonic: GOLDEN_MNEMONIC_12,
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.mnemonic).toBe(GOLDEN_MNEMONIC_12);
      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0]).toMatchObject({
        address: '0x9858EfFD232B4033E47d90003D41EC34EcaEda94',
        privateKey: '1ab42cc412b618bdea3a599e3c9bae199ebf030895b039e9db1e30dafb12b727',
      });
    });

    it('should retain legacy normalization for default EVM recovery', async () => {
      const phrase = bip39.entropyToMnemonic(Buffer.alloc(16, 95));
      // Newer Unicode versions normalize this modifier letter to ASCII q.
      const mnemonic = phrase.replace('q', String.fromCodePoint(0x107a5));

      const result = await generator.generateWallet({ chainId: 'ETH', mnemonic });

      expect(result.error).toBeUndefined();
      expect(result.addresses[0]).toMatchObject({
        address: '0xd55Ce6d9Fd6E36cDBD77964Cad66D4F579dA3506',
        privateKey: '658db209408d65972bdc4ce57fa10e15466d93e1f17c853cd453034b6ef357b4',
      });
    });

    it('should generate multiple addresses when supported by the chain', async () => {
      generator = new EVMWalletGenerator({ ...mockChainConfig, flags: [...mockChainConfig.flags, 'n'] }, 'ETH');
      const options: WalletGenerationOptions = {
        chainId: 'ETH',
        numberOfAddresses: 3,
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(4);
      
      result.addresses.forEach((address, index) => {
        expect(address.index).toBe(index);
        expect(address.address).toMatch(/^0x[0-9a-fA-F]{40}$/);
        expect(address.privateKey).toMatch(/^[0-9a-fA-F]{64}$/);
        expect(address.show).toBe(true);
      });

      // Addresses should be different
      const addresses = result.addresses.map(a => a.address);
      const uniqueAddresses = new Set(addresses);
      expect(uniqueAddresses.size).toBe(4);
    });

    it('should generate deterministic addresses from the same mnemonic for n>1', async () => {
      generator = new EVMWalletGenerator({ ...mockChainConfig, flags: [...mockChainConfig.flags, 'n'] }, 'ETH');
      const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      const options: WalletGenerationOptions = {
        chainId: 'ETH',
        mnemonic: testMnemonic,
        numberOfAddresses: 2,
      };

      const result1 = await generator.generateWallet(options);
      const result2 = await generator.generateWallet(options);

      expect(result1.addresses).toHaveLength(3);
      expect(result1.addresses).toEqual(result2.addresses);
    });

    it('should handle invalid mnemonic', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'ETH',
        mnemonic: 'invalid mnemonic phrase',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeDefined();
      expect(result.error).toContain('Invalid mnemonic phrase');
      expect(result.addresses).toHaveLength(0);
    });

    it('should handle chain ID mismatch', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC', // Wrong chain ID
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeDefined();
      expect(result.error).toContain('Chain ID mismatch');
      expect(result.addresses).toHaveLength(0);
    });

    it('should handle unsupported format', async () => {
      // Create a config with specific formats to test format validation
      const configWithFormats: ChainConfig = {
        ...mockChainConfig,
        defaultFormat: 'ERC20',
        formats: {
          ERC20: {
            format: 'ERC20',
            startsWith: '0x',
            prefixTest: '[0-9a-fA-F]',
          },
        },
      };

      const generatorWithFormats = new EVMWalletGenerator(configWithFormats, 'ETH');
      const options: WalletGenerationOptions = {
        chainId: 'ETH',
        format: 'unsupported-format',
      };

      const result = await generatorWithFormats.generateWallet(options);

      expect(result.error).toBeDefined();
      expect(result.error).toContain('Unsupported format');
      expect(result.addresses).toHaveLength(0);
    });
  });

  describe('generateAddress', () => {
    it('should generate valid EVM address', async () => {
      const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      
      const addressData = await (generator as any).generateAddress(testMnemonic, 0);

      expect(addressData.address).toMatch(/^0x[0-9a-fA-F]{40}$/);
      expect(addressData.privateKey).toMatch(/^[0-9a-fA-F]{64}$/);
    });

    it('should generate different addresses for different indices', async () => {
      const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      
      const address0 = await (generator as any).generateAddress(testMnemonic, 0, undefined, true);
      const address1 = await (generator as any).generateAddress(testMnemonic, 1);

      expect(address0.address).not.toBe(address1.address);
      expect(address0.privateKey).not.toBe(address1.privateKey);
    });

    it('should generate consistent addresses for same mnemonic and index', async () => {
      const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      
      const address1 = await (generator as any).generateAddress(testMnemonic, 0);
      const address2 = await (generator as any).generateAddress(testMnemonic, 0);

      expect(address1.address).toBe(address2.address);
      expect(address1.privateKey).toBe(address2.privateKey);
      expect(address1.publicKey).toBe(address2.publicKey);
    });
  });

  describe('getSupportedFeatures', () => {
    it('should return basic EVM features', () => {
      const features = generator.getSupportedFeatures();
      
      expect(features).toContain('m'); // mnemonic
      expect(features).toContain('p'); // prefix
      expect(features).toContain('s'); // suffix
    });

    it('should include format support when chain has multiple formats', () => {
      const configWithFormats: ChainConfig = {
        ...mockChainConfig,
        defaultFormat: 'ERC20',
        formats: {
          ERC20: {
            format: 'ERC20',
            startsWith: '0x',
            prefixTest: '[0-9a-fA-F]',
          },
          BEP20: {
            format: 'BEP20',
            startsWith: '0x',
            prefixTest: '[0-9a-fA-F]',
          },
        },
      };

      const generatorWithFormats = new EVMWalletGenerator(configWithFormats, 'BNB');
      const features = generatorWithFormats.getSupportedFeatures();
      
      expect(features).toContain('f'); // format support
    });
  });

  describe('validateMnemonic', () => {
    it('should validate correct mnemonic', () => {
      const validMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      expect(generator.validateMnemonic(validMnemonic)).toBe(true);
    });

    it('should reject invalid mnemonic', () => {
      const invalidMnemonic = 'invalid mnemonic phrase';
      expect(generator.validateMnemonic(invalidMnemonic)).toBe(false);
    });

    it('should reject empty mnemonic', () => {
      expect(generator.validateMnemonic('')).toBe(false);
    });
  });

  describe('prefix and suffix matching', () => {
    it('should match prefix correctly', () => {
      const address = '0xabcdef1234567890abcdef1234567890abcdef12';
      
      expect((generator as any).matchesPrefix(address, 'abc', false)).toBe(true);
      expect((generator as any).matchesPrefix(address, 'ABC', false)).toBe(true);
      expect((generator as any).matchesPrefix(address, 'xyz', false)).toBe(false);
    });

    it('should match prefix case-sensitively', () => {
      const address = '0xAbcdef1234567890abcdef1234567890abcdef12';
      
      expect((generator as any).matchesPrefix(address, 'Abc', true)).toBe(true);
      expect((generator as any).matchesPrefix(address, 'abc', true)).toBe(false);
    });

    it('should match suffix correctly', () => {
      const address = '0x1234567890abcdef1234567890abcdef12345678';
      
      expect((generator as any).matchesSuffix(address, '5678', false)).toBe(true);
      expect((generator as any).matchesSuffix(address, '5678', true)).toBe(true);
      expect((generator as any).matchesSuffix(address, '1234', false)).toBe(false);
    });

    it('should match suffix case-sensitively', () => {
      const address = '0x1234567890abcdef1234567890abcdef12345ABC';
      
      expect((generator as any).matchesSuffix(address, 'ABC', true)).toBe(true);
      expect((generator as any).matchesSuffix(address, 'abc', true)).toBe(false);
      expect((generator as any).matchesSuffix(address, 'abc', false)).toBe(true);
    });
  });

  describe('format support', () => {
    it('should support default format', () => {
      expect(generator.supportsFormat()).toBe(true);
      expect(generator.supportsFormat(undefined)).toBe(true);
    });

    it('should support configured formats', () => {
      const configWithFormats: ChainConfig = {
        ...mockChainConfig,
        defaultFormat: 'ERC20',
        formats: {
          ERC20: {
            format: 'ERC20',
            startsWith: '0x',
            prefixTest: '[0-9a-fA-F]',
          },
          BEP20: {
            format: 'BEP20',
            startsWith: '0x',
            prefixTest: '[0-9a-fA-F]',
          },
        },
      };

      const generatorWithFormats = new EVMWalletGenerator(configWithFormats, 'BNB');
      
      expect(generatorWithFormats.supportsFormat('ERC20')).toBe(true);
      expect(generatorWithFormats.supportsFormat('BEP20')).toBe(true);
      expect(generatorWithFormats.supportsFormat('unsupported')).toBe(false);
    });

    it('should get available formats', () => {
      const configWithFormats: ChainConfig = {
        ...mockChainConfig,
        defaultFormat: 'ERC20',
        formats: {
          ERC20: {
            format: 'ERC20',
            startsWith: '0x',
            prefixTest: '[0-9a-fA-F]',
          },
          BEP20: {
            format: 'BEP20',
            startsWith: '0x',
            prefixTest: '[0-9a-fA-F]',
          },
        },
      };

      const generatorWithFormats = new EVMWalletGenerator(configWithFormats, 'BNB');
      const formats = generatorWithFormats.getAvailableFormats();
      
      expect(formats).toContain('ERC20');
      expect(formats).toContain('BEP20');
      expect(formats).toHaveLength(2);
    });
  });

  describe('capabilities', () => {
    it('should return correct capabilities', () => {
      const capabilities = generator.getCapabilities();
      
      expect(capabilities.supportsMnemonic).toBe(true);
      expect(capabilities.supportsMultipleAddresses).toBe(true);
      expect(capabilities.supportsPrefix).toBe(true);
      expect(capabilities.supportsSuffix).toBe(true);
      expect(capabilities.supportedMnemonicLengths).toEqual([12, 15, 18, 21, 24]);
    });
  });

  describe('cross-chain compatibility', () => {
    it('should work with different EVM chains', async () => {
      const chains = [
        { id: 'ETH', title: 'Ethereum' },
        { id: 'BNB', title: 'Binance Smart Chain' },
        { id: 'MATIC', title: 'Polygon' },
      ];

      for (const chain of chains) {
        const chainConfig: ChainConfig = {
          title: chain.title,
          network: 'EVM',
          startsWith: '0x',
          prefixTest: '[0-9a-fA-F]',
          apps: ['metamask'],
          flags: ['m', 'p', 's'],
        };

        const chainGenerator = new EVMWalletGenerator(chainConfig, chain.id);
        const options: WalletGenerationOptions = {
          chainId: chain.id,
          mnemonic: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
        };

        const result = await chainGenerator.generateWallet(options);

        expect(result.error).toBeUndefined();
        expect(result.addresses).toHaveLength(1);
        expect(result.addresses[0].address).toMatch(/^0x[0-9a-fA-F]{40}$/);
      }
    });
  });
});
