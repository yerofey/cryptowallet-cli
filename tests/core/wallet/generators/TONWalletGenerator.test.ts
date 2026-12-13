/**
 * Unit tests for TONWalletGenerator
 */

import { TONWalletGenerator } from '../../../../src/core/wallet/generators/TONWalletGenerator.js';
import { ChainConfig } from '../../../../src/types/chain.js';
import { WalletGenerationOptions } from '../../../../src/types/wallet.js';
import { GOLDEN_MNEMONIC_24 } from '../../../fixtures/golden-mnemonic.js';

// Public TON-native vector from tests/fixtures/expected-addresses.json.
const TON_MNEMONIC = 'collect void save electric mesh anxiety render royal stairs tiger demise smart';

describe('TONWalletGenerator', () => {
  let generator: TONWalletGenerator;
  let mockChainConfig: ChainConfig;

  beforeEach(() => {
    mockChainConfig = {
      title: 'The Open Network',
      network: 'TON',
      defaultFormat: 'W5',
      startsWith: 'EQ|UQ',
      prefixTest: '[0-9a-zA-Z-_]',
      rareSymbols: '[0-9]',
      apps: ['tonkeeper', 'tonhub', 'trustwallet'],
      flags: ['m', 'p', 's', 'f'],
      formats: {
        'W5': {
          format: 'W5',
          startsWith: 'EQ|UQ',
          prefixTest: '[0-9a-zA-Z-_]',
          rareSymbols: '[0-9]',
          apps: ['tonkeeper', 'tonhub', 'trustwallet'],
          flags: ['m', 'p', 's'],
          requiresActivation: true
        },
        'V4R1': {
          format: 'V4R1',
          startsWith: 'EQ',
          prefixTest: '[0-9a-zA-Z-_]',
          rareSymbols: '[0-9]',
          apps: ['tonkeeper', 'tonhub', 'trustwallet'],
          flags: ['m', 'p', 's'],
          requiresActivation: true
        },
        'V4R2': {
          format: 'V4R2',
          startsWith: 'EQ|UQ',
          prefixTest: '[0-9a-zA-Z-_]',
          rareSymbols: '[0-9]',
          apps: ['tonkeeper', 'tonhub', 'trustwallet'],
          flags: ['m', 'p', 's'],
          requiresActivation: true
        }
      }
    };
    generator = new TONWalletGenerator(mockChainConfig);
  });

  describe('constructor', () => {
    it('should initialize with correct chain ID', () => {
      expect(generator.chainId).toBe('TON');
    });

    it('should store chain configuration', () => {
      expect(generator.getChainConfig()).toEqual(mockChainConfig);
    });
  });

  describe('generateWallet', () => {
    it('should generate a wallet with default options', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'TON',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(2);
      expect(result.addresses[0]?.address).toStartWith('UQ');
      expect(result.addresses[1]?.address).toStartWith('EQ');
      expect(result.addresses.every(address => !address.privateKey && !address.publicKey)).toBe(true);
      expect(result.mnemonic?.split(' ')).toHaveLength(12);
      expect(result.format).toBe('W5');
    });

    it('should generate wallet with specific format', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'TON',
        format: 'V4R2',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.format).toBe('V4R2');
      expect(result.addresses).toHaveLength(2);
    });

    it('restores distinct V4R1 and V4R2 wallets from the same 12 words', async () => {
      const recover = (format: string) => generator.generateWallet({
        chainId: 'TON',
        mnemonic: TON_MNEMONIC,
        format,
      });

      expect(await recover('V4R1')).toEqual({
        addresses: [{
          index: 0,
          address: 'EQDr7fiqWY3_XxIf6B3ZK_0aUU74hZi46cP2awVFt1ADEEaO',
          title: 'v4R1',
        }],
        mnemonic: TON_MNEMONIC,
        format: 'V4R1',
      });
      expect(await recover('V4R2')).toEqual({
        addresses: [{
          index: 0,
          address: 'UQCVI4oQTGOeW5PZ5Mnisuot3TE25ynWTWYz7Jttdjrx5_k4',
          title: 'v4R2 (UQ): best for wallets (non-bounceable)',
        }, {
          index: 1,
          address: 'EQCVI4oQTGOeW5PZ5Mnisuot3TE25ynWTWYz7Jttdjrx56T9',
          title: 'v4R2 (EQ): best for smart contracts (bounceable)',
          breakLine: true,
          show: true,
        }],
        mnemonic: TON_MNEMONIC,
        format: 'V4R2',
      });
    });

    it('should return error when multiple addresses requested (not supported)', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'TON',
        numberOfAddresses: 3,
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeDefined();
      expect(result.addresses).toHaveLength(0);
    });

    it('should use provided mnemonic', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'TON',
        mnemonic: TON_MNEMONIC,
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.mnemonic).toBe(TON_MNEMONIC);
      expect(result.addresses).toHaveLength(2);
    });

    it('should generate deterministic addresses from same mnemonic', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'TON',
        mnemonic: TON_MNEMONIC,
      };

      const result1 = await generator.generateWallet(options);
      const result2 = await generator.generateWallet(options);

      expect(result1.addresses).not.toHaveLength(0);
      expect(result1.addresses).toEqual(result2.addresses);
    });

    it('rejects a BIP39-only recovery phrase', async () => {
      const result = await generator.generateWallet({
        chainId: 'TON',
        mnemonic: GOLDEN_MNEMONIC_24,
      });
      expect(result.error).toBe('Invalid mnemonic phrase');
      expect(result.addresses).toHaveLength(0);
    });

    it('should return error for invalid mnemonic', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'TON',
        mnemonic: 'invalid mnemonic phrase',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeDefined();
      expect(result.addresses).toHaveLength(0);
    });

    it('should return error for unsupported format', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'TON',
        format: 'unsupported',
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
      expect(features).toEqual(['m', 'p', 's', 'f']);
    });
  });

  describe('validateMnemonic', () => {
    it('should recognize a native mnemonic shape', () => {
      expect(generator.validateMnemonic(TON_MNEMONIC)).toBe(true);
    });

    it('should reject invalid mnemonic', () => {
      const invalidMnemonic = 'invalid mnemonic phrase';
      expect(generator.validateMnemonic(invalidMnemonic)).toBe(false);
    });
  });

  describe('format support', () => {
    it('should support W5 format', () => {
      expect(generator.supportsFormat('W5')).toBe(true);
    });

    it('should support V4R2 format', () => {
      expect(generator.supportsFormat('V4R2')).toBe(true);
    });

    it('should not support unsupported format', () => {
      expect(generator.supportsFormat('unsupported')).toBe(false);
    });

    it('should return available formats', () => {
      const formats = generator.getAvailableFormats();
      expect(formats).toContain('W5');
      expect(formats).toContain('V4R2');
    });
  });

  describe('prefix and suffix matching', () => {
    it('should match prefix correctly', async () => {
      
      // Generate a wallet first to get an address
      const options: WalletGenerationOptions = {
        chainId: 'TON',
        mnemonic: TON_MNEMONIC,
      };
      
      const result = await generator.generateWallet(options);
      const address = result.addresses[0].address;
      
      // TON addresses start with EQ or UQ, so test prefix after that
      const addressWithoutPrefix = address.startsWith('EQ') || address.startsWith('UQ') 
        ? address.slice(2) 
        : address;
      const prefix = addressWithoutPrefix.slice(0, 2);
      const matchesPrefix = (generator as any).matchesPrefix(address, prefix, false);
      expect(matchesPrefix).toBe(true);
    });

    it('should match suffix correctly', async () => {
      
      // Generate a wallet first to get an address
      const options: WalletGenerationOptions = {
        chainId: 'TON',
        mnemonic: TON_MNEMONIC,
      };
      
      const result = await generator.generateWallet(options);
      const address = result.addresses[0].address;
      
      // Test suffix matching
      const suffix = address.slice(-2);
      const matchesSuffix = (generator as any).matchesSuffix(address, suffix, false);
      expect(matchesSuffix).toBe(true);
    });
  });

  describe('getCapabilities', () => {
    it('should return correct capabilities', () => {
      const capabilities = generator.getCapabilities();
      
      expect(capabilities.supportsMnemonic).toBe(true);
      expect(capabilities.supportsMultipleAddresses).toBe(false);
      expect(capabilities.supportsPrefix).toBe(true);
      expect(capabilities.supportsSuffix).toBe(true);
      expect(capabilities.supportsFormats).toBe(true);
      expect(capabilities.supportedMnemonicLengths).toEqual([12, 15, 18, 21, 24]);
    });
  });
});
