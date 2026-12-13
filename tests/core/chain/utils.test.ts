/**
 * Unit tests for chain utilities
 */

// Jest is configured globally, no need to import
import {
  isSupportedChain,
  getAllSupportedChainIds,
  hasMultipleFormats,
  getEffectiveFormat,
  supportsFeature,
  getFeatureDescriptions,
  isBetaChain,
  normalizeChainId,
  isValidPrefixPattern
} from '../../../src/core/chain/utils.js';
import type { ChainConfig } from '../../../src/types/chain.js';

describe('Chain Utilities', () => {
  describe('isSupportedChain', () => {
    it('should return true for supported chains', () => {
      expect(isSupportedChain('BTC')).toBe(true);
      expect(isSupportedChain('ETH')).toBe(true);
      expect(isSupportedChain('SOL')).toBe(true);
      expect(isSupportedChain('ONE')).toBe(true);
      expect(isSupportedChain('PLS')).toBe(true);
    });

    it('should return false for unsupported chains', () => {
      expect(isSupportedChain('INVALID')).toBe(false);
      expect(isSupportedChain('FAKE')).toBe(false);
    });
  });

  describe('getAllSupportedChainIds', () => {
    it('should return array of all supported chain IDs', () => {
      const chains = getAllSupportedChainIds();
      
      expect(Array.isArray(chains)).toBe(true);
      expect(chains).toContain('BTC');
      expect(chains).toContain('ETH');
      expect(chains).toContain('SOL');
      expect(chains.length).toBe(33);
    });
  });

  describe('hasMultipleFormats', () => {
    it('should return true for config with multiple formats', () => {
      const config: ChainConfig = {
        title: 'Bitcoin',
        startsWith: 'bc1q',
        prefixTest: '[0-9a-z]',
        flags: ['m'],
        formats: {
          legacy: { format: 'legacy', startsWith: '1' },
          bech32: { format: 'bech32', startsWith: 'bc1q' }
        }
      };

      expect(hasMultipleFormats(config)).toBe(true);
    });

    it('should return false for config without formats', () => {
      const config: ChainConfig = {
        title: 'Ethereum',
        startsWith: '0x',
        prefixTest: '[0-9a-fA-F]',
        flags: ['m']
      };

      expect(hasMultipleFormats(config)).toBe(false);
    });
  });

  describe('getEffectiveFormat', () => {
    const config: ChainConfig = {
      title: 'Bitcoin',
      startsWith: '1',
      prefixTest: '[1-9a-zA-Z]',
      flags: ['m'],
      defaultFormat: 'bech32',
      formats: {
        legacy: { format: 'legacy', startsWith: '1' },
        bech32: { format: 'bech32', startsWith: 'bc1q' }
      }
    };

    it('should return requested format if available', () => {
      expect(getEffectiveFormat(config, 'legacy')).toBe('legacy');
    });

    it('should return default format if no format requested', () => {
      expect(getEffectiveFormat(config)).toBe('bech32');
    });

    it('should return first format if no default specified', () => {
      const configWithoutDefault = { ...config };
      delete configWithoutDefault.defaultFormat;
      
      expect(getEffectiveFormat(configWithoutDefault)).toBe('legacy');
    });

    it('should return null for config without formats', () => {
      const configWithoutFormats: ChainConfig = {
        title: 'Ethereum',
        startsWith: '0x',
        prefixTest: '[0-9a-fA-F]',
        flags: ['m']
      };

      expect(getEffectiveFormat(configWithoutFormats)).toBe(null);
    });
  });

  describe('supportsFeature', () => {
    const config: ChainConfig = {
      title: 'Bitcoin',
      startsWith: 'bc1q',
      prefixTest: '[0-9a-z]',
      flags: ['m', 'p', 's', 'f']
    };

    it('should return true for supported features', () => {
      expect(supportsFeature(config, 'm')).toBe(true);
      expect(supportsFeature(config, 'p')).toBe(true);
    });

    it('should return false for unsupported features', () => {
      expect(supportsFeature(config, 'n')).toBe(false);
      expect(supportsFeature(config, 'g')).toBe(false);
    });
  });

  describe('getFeatureDescriptions', () => {
    it('should return descriptions for supported features', () => {
      const config: ChainConfig = {
        title: 'Bitcoin',
        startsWith: 'bc1q',
        prefixTest: '[0-9a-z]',
        flags: ['m', 'p', 's']
      };

      const descriptions = getFeatureDescriptions(config);
      
      expect(descriptions).toContain('Mnemonic generation');
      expect(descriptions).toContain('Prefix customization');
      expect(descriptions).toContain('Suffix customization');
      expect(descriptions).not.toContain('Multiple wallet generation');
    });
  });

  describe('isBetaChain', () => {
    it('should return true for beta chains', () => {
      const config: ChainConfig = {
        title: 'Test Chain',
        startsWith: 't',
        prefixTest: '[a-z]',
        flags: ['m'],
        beta: true
      };

      expect(isBetaChain(config)).toBe(true);
    });

    it('should return false for non-beta chains', () => {
      const config: ChainConfig = {
        title: 'Test Chain',
        startsWith: 't',
        prefixTest: '[a-z]',
        flags: ['m']
      };

      expect(isBetaChain(config)).toBe(false);
    });
  });

  describe('normalizeChainId', () => {
    it('should convert to uppercase', () => {
      expect(normalizeChainId('btc')).toBe('BTC');
      expect(normalizeChainId('eth')).toBe('ETH');
      expect(normalizeChainId('BTC')).toBe('BTC');
    });
  });

  describe('isValidPrefixPattern', () => {
    it('should return true for valid regex patterns', () => {
      expect(isValidPrefixPattern('[0-9a-z]')).toBe(true);
      expect(isValidPrefixPattern('[1-9a-zA-Z]')).toBe(true);
      expect(isValidPrefixPattern('(?![0OI])[1-9a-zA-Z]')).toBe(true);
    });

    it('should return false for invalid regex patterns', () => {
      expect(isValidPrefixPattern('[')).toBe(false);
      expect(isValidPrefixPattern('(?')).toBe(false);
    });
  });
});
