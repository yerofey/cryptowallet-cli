/**
 * Unit tests for SolanaWalletGenerator
 */

import { SolanaWalletGenerator } from '../../../../src/core/wallet/generators/SolanaWalletGenerator.js';
import { ChainConfig } from '../../../../src/types/chain.js';
import { WalletGenerationOptions } from '../../../../src/types/wallet.js';
import { Keypair } from '@solana/web3.js';
import bs58 from 'bs58';

describe('SolanaWalletGenerator', () => {
  let generator: SolanaWalletGenerator;
  let mockChainConfig: ChainConfig;

  beforeEach(() => {
    mockChainConfig = {
      title: 'Solana',
      network: 'SVM',
      startsWith: '',
      prefixTest: '[1-9a-zA-Z]',
      apps: ['phantom', 'jupiter', 'trustwallet'],
      flags: ['m', 'n', 'p', 's'],
    };
    generator = new SolanaWalletGenerator(mockChainConfig);
  });

  describe('constructor', () => {
    it('should initialize with correct chain ID', () => {
      expect(generator.chainId).toBe('SOL');
    });

    it('should store chain configuration', () => {
      expect(generator.getChainConfig()).toEqual(mockChainConfig);
    });
  });

  describe('generateWallet', () => {
    it('should generate a wallet with default options', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'SOL',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(1);
      const address = result.addresses[0];
      expect(address?.index).toBe(0);
      expect(address?.publicKey).toBeUndefined();
      const secretKey = bs58.decode(address?.privateKey ?? '');
      expect(Keypair.fromSecretKey(secretKey).publicKey.toBase58()).toBe(address?.address);
      expect(result.mnemonic?.split(' ')).toHaveLength(24);
    });

    it('should generate multiple addresses when requested', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'SOL',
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
      const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      const options: WalletGenerationOptions = {
        chainId: 'SOL',
        mnemonic: testMnemonic,
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.mnemonic).toBe(testMnemonic);
      expect(result.addresses).toHaveLength(1);
    });

    it('should generate deterministic addresses from same mnemonic', async () => {
      const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      const options: WalletGenerationOptions = {
        chainId: 'SOL',
        mnemonic: testMnemonic,
      };

      const result1 = await generator.generateWallet(options);
      const result2 = await generator.generateWallet(options);

      expect(result1.addresses[0].address).toBe(result2.addresses[0].address);
      expect(result1.addresses[0].privateKey).toBe(result2.addresses[0].privateKey);
    });

    it('should return error for invalid mnemonic', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'SOL',
        mnemonic: 'invalid mnemonic phrase',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeDefined();
      expect(result.addresses).toHaveLength(0);
    });

    it('should return error for wrong chain ID', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeDefined();
      expect(result.addresses).toHaveLength(0);
    });
  });

  describe('getSupportedFeatures', () => {
    it('should return correct supported features', () => {
      const features = generator.getSupportedFeatures();
      expect(features).toEqual(['m', 'n', 'p', 's']);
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
  });

  describe('prefix and suffix matching', () => {
    it('should match prefix correctly', async () => {
      const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      
      // Generate a wallet first to get an address
      const options: WalletGenerationOptions = {
        chainId: 'SOL',
        mnemonic: testMnemonic,
      };
      
      const result = await generator.generateWallet(options);
      const address = result.addresses[0].address;
      
      // Test prefix matching
      const prefix = address.slice(0, 2);
      const matchesPrefix = (generator as any).matchesPrefix(address, prefix, false);
      expect(matchesPrefix).toBe(true);
      
      const nonMatchingPrefix = 'ZZ';
      const doesNotMatchPrefix = (generator as any).matchesPrefix(address, nonMatchingPrefix, false);
      expect(doesNotMatchPrefix).toBe(false);
    });

    it('should match suffix correctly', async () => {
      const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      
      // Generate a wallet first to get an address
      const options: WalletGenerationOptions = {
        chainId: 'SOL',
        mnemonic: testMnemonic,
      };
      
      const result = await generator.generateWallet(options);
      const address = result.addresses[0].address;
      
      // Test suffix matching
      const suffix = address.slice(-2);
      const matchesSuffix = (generator as any).matchesSuffix(address, suffix, false);
      expect(matchesSuffix).toBe(true);
      
      const nonMatchingSuffix = 'ZZ';
      const doesNotMatchSuffix = (generator as any).matchesSuffix(address, nonMatchingSuffix, false);
      expect(doesNotMatchSuffix).toBe(false);
    });
  });

  describe('getCapabilities', () => {
    it('should return correct capabilities', () => {
      const capabilities = generator.getCapabilities();
      
      expect(capabilities.supportsMnemonic).toBe(true);
      expect(capabilities.supportsMultipleAddresses).toBe(true);
      expect(capabilities.supportsPrefix).toBe(true);
      expect(capabilities.supportsSuffix).toBe(true);
      expect(capabilities.supportsFormats).toBe(false);
      expect(capabilities.supportedMnemonicLengths).toEqual([12, 15, 18, 21, 24]);
    });
  });
});
