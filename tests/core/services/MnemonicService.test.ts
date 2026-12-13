/**
 * Tests for MnemonicService
 */

import { MnemonicService } from '../../../src/core/services/MnemonicService.js';

describe('MnemonicService', () => {
  let mnemonicService: MnemonicService;

  beforeEach(() => {
    mnemonicService = new MnemonicService();
  });

  describe('generateMnemonic', () => {
    it('should generate BIP39 mnemonic for Bitcoin', async () => {
      const result = await mnemonicService.generateMnemonic({
        chainId: 'BTC',
        length: 12
      });

      expect(result.mnemonic).toBeDefined();
      expect(result.type).toBe('bip39');
      expect(result.isBip39Compatible).toBe(true);
      expect(result.metadata?.wordCount).toBe(12);
      expect(result.metadata?.entropyBits).toBe(128);
      
      // Verify it's a valid 12-word mnemonic
      const words = result.mnemonic.split(' ');
      expect(words).toHaveLength(12);
    });

    it('should generate BIP39 mnemonic for Ethereum', async () => {
      const result = await mnemonicService.generateMnemonic({
        chainId: 'ETH',
        length: 24
      });

      expect(result.mnemonic).toBeDefined();
      expect(result.type).toBe('bip39');
      expect(result.isBip39Compatible).toBe(true);
      expect(result.metadata?.wordCount).toBe(24);
      expect(result.metadata?.entropyBits).toBe(256);
      
      // Verify it's a valid 24-word mnemonic
      const words = result.mnemonic.split(' ');
      expect(words).toHaveLength(24);
    });

    it('should generate TON-specific mnemonic', async () => {
      const result = await mnemonicService.generateMnemonic({
        chainId: 'TON',
        length: 24
      });

      expect(result.mnemonic).toBeDefined();
      expect(result.type).toBe('ton');
      expect(result.isBip39Compatible).toBe(false);
      expect(result.metadata?.wordCount).toBe(24);
      
      // TON typically uses 24 words
      const words = result.mnemonic.split(' ');
      expect(words).toHaveLength(24);
    });

    it('should generate Stellar-specific mnemonic', async () => {
      const result = await mnemonicService.generateMnemonic({
        chainId: 'XLM',
        length: 12
      });

      expect(result.mnemonic).toBeDefined();
      expect(result.type).toBe('stellar');
      expect(result.isBip39Compatible).toBe(true);
      expect(result.metadata?.wordCount).toBe(12);
    });

    it('should generate Ripple-specific mnemonic', async () => {
      const result = await mnemonicService.generateMnemonic({
        chainId: 'XRP',
        length: 15
      });

      expect(result.mnemonic).toBeDefined();
      expect(result.type).toBe('ripple');
      expect(result.isBip39Compatible).toBe(true);
      expect(result.metadata?.wordCount).toBe(15);
    });

    it('should generate Tezos-specific mnemonic', async () => {
      const result = await mnemonicService.generateMnemonic({
        chainId: 'XTZ',
        length: 18
      });

      expect(result.mnemonic).toBeDefined();
      expect(result.type).toBe('tezos');
      expect(result.isBip39Compatible).toBe(true);
      expect(result.metadata?.wordCount).toBe(18);
    });

    it('should generate Sui-specific mnemonic', async () => {
      const result = await mnemonicService.generateMnemonic({
        chainId: 'SUI',
        length: 21
      });

      expect(result.mnemonic).toBeDefined();
      expect(result.type).toBe('sui');
      expect(result.isBip39Compatible).toBe(true);
      expect(result.metadata?.wordCount).toBe(21);
    });

    it('should fallback to BIP39 for unknown chains', async () => {
      const result = await mnemonicService.generateMnemonic({
        chainId: 'UNKNOWN_CHAIN',
        length: 12
      });

      expect(result.mnemonic).toBeDefined();
      expect(result.type).toBe('bip39');
      expect(result.isBip39Compatible).toBe(true);
      expect(result.metadata?.wordCount).toBe(12);
    });

    it('should handle different languages', async () => {
      const result = await mnemonicService.generateMnemonic({
        chainId: 'BTC',
        length: 12,
        language: 'english'
      });

      expect(result.mnemonic).toBeDefined();
      expect(result.metadata?.language).toBe('english');
    });

    it('should generate different mnemonics on each call', async () => {
      const result1 = await mnemonicService.generateMnemonic({
        chainId: 'BTC',
        length: 12
      });
      
      const result2 = await mnemonicService.generateMnemonic({
        chainId: 'BTC',
        length: 12
      });

      expect(result1.mnemonic).not.toBe(result2.mnemonic);
    });
  });

  describe('validateMnemonic', () => {
    it('should validate BIP39 mnemonics for Bitcoin', async () => {
      // Generate a valid mnemonic first
      const result = await mnemonicService.generateMnemonic({
        chainId: 'BTC',
        length: 12
      });

      const isValid = await mnemonicService.validateMnemonic(result.mnemonic, 'BTC');
      expect(isValid).toBe(true);
    });

    it('should validate BIP39 mnemonics for Ethereum', async () => {
      const result = await mnemonicService.generateMnemonic({
        chainId: 'ETH',
        length: 24
      });

      const isValid = await mnemonicService.validateMnemonic(result.mnemonic, 'ETH');
      expect(isValid).toBe(true);
    });

    it('should validate TON mnemonics', async () => {
      const result = await mnemonicService.generateMnemonic({
        chainId: 'TON',
        length: 24
      });

      const isValid = await mnemonicService.validateMnemonic(result.mnemonic, 'TON');
      expect(isValid).toBe(true);
    });

    it('should reject invalid mnemonics', async () => {
      const invalidMnemonic = 'invalid mnemonic phrase that should not validate';
      
      const isValid = await mnemonicService.validateMnemonic(invalidMnemonic, 'BTC');
      expect(isValid).toBe(false);
    });

    it('should reject empty mnemonics', async () => {
      const isValid = await mnemonicService.validateMnemonic('', 'BTC');
      expect(isValid).toBe(false);
    });

    it('should handle validation for all supported chains', async () => {
      const chains = ['BTC', 'ETH', 'SOL', 'ADA', 'XRP', 'XLM', 'TON', 'XTZ', 'SUI'];
      
      for (const chainId of chains) {
        const result = await mnemonicService.generateMnemonic({
          chainId,
          length: 12
        });
        
        const isValid = await mnemonicService.validateMnemonic(result.mnemonic, chainId);
        expect(isValid).toBe(true);
      }
    });
  });

  describe('getSupportedLengths', () => {
    it('should return correct lengths for BIP39 chains', () => {
      const lengths = mnemonicService.getSupportedLengths('BTC');
      expect(lengths).toEqual([12, 15, 18, 21, 24]);
    });

    it('should return TON-specific lengths', () => {
      const lengths = mnemonicService.getSupportedLengths('TON');
      expect(lengths).toEqual([12, 24]);
    });

    it('should return Stellar-specific lengths', () => {
      const lengths = mnemonicService.getSupportedLengths('XLM');
      expect(lengths).toEqual([12, 24]);
    });

    it('should return standard lengths for most chains', () => {
      const chains = ['ETH', 'SOL', 'ADA', 'XRP', 'XTZ', 'SUI'];
      
      for (const chainId of chains) {
        const lengths = mnemonicService.getSupportedLengths(chainId);
        expect(lengths).toEqual([12, 15, 18, 21, 24]);
      }
    });

    it('should fallback to standard lengths for unknown chains', () => {
      const lengths = mnemonicService.getSupportedLengths('UNKNOWN_CHAIN');
      expect(lengths).toEqual([12, 15, 18, 21, 24]);
    });
  });

  describe('chain-specific behavior', () => {
    it('should handle all EVM chains consistently', async () => {
      const evmChains = ['ETH', 'BNB', 'ETC'];
      
      for (const chainId of evmChains) {
        const result = await mnemonicService.generateMnemonic({
          chainId,
          length: 12
        });
        
        expect(result.type).toBe('bip39');
        expect(result.isBip39Compatible).toBe(true);
      }
    });

    it('should handle all Bitcoin-like chains consistently', async () => {
      const bitcoinChains = ['BTC', 'BCH', 'BTG', 'DASH', 'DOGE', 'LTC', 'ZEC'];
      
      for (const chainId of bitcoinChains) {
        const result = await mnemonicService.generateMnemonic({
          chainId,
          length: 12
        });
        
        expect(result.type).toBe('bip39');
        expect(result.isBip39Compatible).toBe(true);
      }
    });

    it('should handle special chains with their specific types', async () => {
      const specialChains = [
        { chainId: 'TON', expectedType: 'ton', expectedCompatible: false },
        { chainId: 'XLM', expectedType: 'stellar', expectedCompatible: true },
        { chainId: 'XRP', expectedType: 'ripple', expectedCompatible: true },
        { chainId: 'XTZ', expectedType: 'tezos', expectedCompatible: true },
        { chainId: 'SUI', expectedType: 'sui', expectedCompatible: true },
      ];
      
      for (const { chainId, expectedType, expectedCompatible } of specialChains) {
        const result = await mnemonicService.generateMnemonic({
          chainId,
          length: 12
        });
        
        expect(result.type).toBe(expectedType);
        expect(result.isBip39Compatible).toBe(expectedCompatible);
      }
    });
  });
});