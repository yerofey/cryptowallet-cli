/**
 * Unit tests for CardanoWalletGenerator
 */

import { CardanoWalletGenerator } from '../../../../src/core/wallet/generators/CardanoWalletGenerator.js';
import { ChainConfig } from '../../../../src/types/chain.js';
import { WalletGenerationOptions } from '../../../../src/types/wallet.js';

describe('CardanoWalletGenerator', () => {
  let generator: CardanoWalletGenerator;
  let mockChainConfig: ChainConfig;

  beforeEach(() => {
    mockChainConfig = {
      title: 'Cardano',
      startsWith: 'addr1q',
      prefixTest: '[a-z0-9]',
      rareSymbols: '[a-z]',
      apps: ['trustwallet', 'vespr', 'eternl', 'nami', 'yoroi', 'daedalus', 'ledger'],
      flags: ['m', 'p', 's'],
    };
    generator = new CardanoWalletGenerator(mockChainConfig);
  });

  describe('constructor', () => {
    it('should initialize with correct chain ID', () => {
      expect(generator.chainId).toBe('ADA');
    });

    it('should store chain configuration', () => {
      expect(generator.getChainConfig()).toEqual(mockChainConfig);
    });
  });

  describe('generateWallet', () => {
    it('should generate a wallet with default options', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'ADA',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(3);
      expect(result.addresses[0]?.address).toStartWith('addr1');
      expect(result.addresses[0]?.privateKey).toBeDefined();
      expect(result.addresses[1]?.address).toStartWith('Ae2');
      expect(result.addresses[2]?.address).toMatch(/^[a-f0-9]{56}$/);
      expect(result.mnemonic?.split(' ')).toHaveLength(15);
    });

    it('should return error when multiple addresses requested (not supported)', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'ADA',
        numberOfAddresses: 3,
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeDefined();
      expect(result.addresses).toHaveLength(0);
    });

    it('should use provided mnemonic', async () => {
      const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      const options: WalletGenerationOptions = {
        chainId: 'ADA',
        mnemonic: testMnemonic,
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.mnemonic).toBe(testMnemonic);
      expect(result.addresses).toHaveLength(3);
    });

    it('should generate deterministic addresses from same mnemonic', async () => {
      const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      const options: WalletGenerationOptions = {
        chainId: 'ADA',
        mnemonic: testMnemonic,
      };

      const result1 = await generator.generateWallet(options);
      const result2 = await generator.generateWallet(options);

      expect(result1.addresses[0].address).toBe(result2.addresses[0].address);
      expect(result1.addresses[0].privateKey).toBe(result2.addresses[0].privateKey);
    });

    it('should return error for invalid mnemonic', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'ADA',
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
      expect(features).toEqual(['m', 'p', 's']);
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

  describe('getCapabilities', () => {
    it('should return correct capabilities', () => {
      const capabilities = generator.getCapabilities();
      
      expect(capabilities.supportsMnemonic).toBe(true);
      expect(capabilities.supportsMultipleAddresses).toBe(false);
      expect(capabilities.supportsPrefix).toBe(true);
      expect(capabilities.supportsSuffix).toBe(true);
      expect(capabilities.supportsFormats).toBe(false);
      expect(capabilities.supportedMnemonicLengths).toEqual([12, 15, 18, 21, 24]);
    });
  });
});
