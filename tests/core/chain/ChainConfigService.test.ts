/**
 * Unit tests for ChainConfigService
 */

import { ChainConfigService } from '../../../src/core/chain/ChainConfigService.js';
import type { ChainConfig, ResolvedChainConfig } from '../../../src/types/chain.js';

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('ChainConfigService', () => {
  let service: ChainConfigService;
  let directory: string;

  const writeConfig = (chain: string, config: unknown): void => {
    writeFileSync(join(directory, `${chain}.json`), JSON.stringify(config));
  };

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'cw-chain-config-'));
    service = new ChainConfigService(directory);
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  describe('loadChainConfig', () => {
    it('should load and cache valid chain configuration', async () => {
      const mockConfig: ChainConfig = {
        title: 'Bitcoin',
        startsWith: 'bc1q',
        prefixTest: '[0-9a-z]',
        flags: ['m', 'p', 's'],
        defaultFormat: 'bech32',
        formats: {
          bech32: {
            format: 'bech32',
            startsWith: 'bc1q',
            prefixTest: '[0-9a-z]',
            path: "m/84'/0",
            purpose: 84
          }
        }
      };

      writeConfig('BTC', mockConfig);

      const result = await service.loadChainConfig('BTC');
      
      expect(result).toEqual(mockConfig);
      
      // A cached configuration remains available after its file is removed.
      rmSync(join(directory, 'BTC.json'));
      const cachedResult = await service.loadChainConfig('BTC');
      expect(cachedResult).toEqual(mockConfig);
    });

    it('should throw error for unsupported chain', async () => {
      await expect(service.loadChainConfig('INVALID')).rejects.toThrow('Chain INVALID is not supported');
    });

    it('should throw error for invalid JSON', async () => {
      writeFileSync(join(directory, 'BTC.json'), 'invalid json');

      await expect(service.loadChainConfig('BTC')).rejects.toThrow();
    });

    it('should validate required fields', async () => {
      const invalidConfig = {
        // Missing title
        startsWith: 'bc1q',
        prefixTest: '[0-9a-z]',
        flags: ['m']
      };

      writeConfig('BTC', invalidConfig);

      await expect(service.loadChainConfig('BTC')).rejects.toThrow('Invalid chain configuration for BTC: Missing required field: title');
    });

    it('should validate flags is an array', async () => {
      const invalidConfig = {
        title: 'Bitcoin',
        startsWith: 'bc1q',
        prefixTest: '[0-9a-z]',
        flags: 'invalid' // Should be array
      };

      writeConfig('BTC', invalidConfig);

      await expect(service.loadChainConfig('BTC')).rejects.toThrow('flags must be an array');
    });

    it('should validate format configurations', async () => {
      const invalidConfig = {
        title: 'Bitcoin',
        startsWith: 'bc1q',
        prefixTest: '[0-9a-z]',
        flags: ['m'],
        formats: {
          bech32: {
            // Missing format field
            startsWith: 'bc1q'
          }
        }
      };

      writeConfig('BTC', invalidConfig);

      await expect(service.loadChainConfig('BTC')).rejects.toThrow("Invalid format 'bech32': Missing required field: format");
    });

    it('should validate default format exists', async () => {
      const invalidConfig = {
        title: 'Bitcoin',
        startsWith: 'bc1q',
        prefixTest: '[0-9a-z]',
        flags: ['m'],
        defaultFormat: 'nonexistent',
        formats: {
          bech32: {
            format: 'bech32',
            startsWith: 'bc1q'
          }
        }
      };

      writeConfig('BTC', invalidConfig);

      await expect(service.loadChainConfig('BTC')).rejects.toThrow("Default format 'nonexistent' not found in available formats");
    });
  });

  describe('getAllSupportedChains', () => {
    it('should return sorted list of supported chains', async () => {
      for (const file of ['BTC.json', 'ETH.json', 'ADA.json', 'README.md']) {
        writeFileSync(join(directory, file), '');
      }

      const result = await service.getAllSupportedChains();
      
      expect(result).toEqual(['ADA', 'BTC', 'ETH']);
    });

    it('should cache the result', async () => {
      writeFileSync(join(directory, 'BTC.json'), '');
      writeFileSync(join(directory, 'ETH.json'), '');

      const result1 = await service.getAllSupportedChains();
      writeFileSync(join(directory, 'ADA.json'), '');
      const result2 = await service.getAllSupportedChains();
      
      expect(result1).toEqual(result2);
    });

    it('should throw error if directory cannot be read', async () => {
      service = new ChainConfigService(join(directory, 'missing'));

      await expect(service.getAllSupportedChains()).rejects.toThrow('Failed to read chains directory:');
    });
  });

  describe('resolveChainFormat', () => {
    const baseConfig: ChainConfig = {
      title: 'Bitcoin',
      network: 'Bitcoin-like',
      startsWith: '1',
      prefixTest: '[1-9a-zA-Z]',
      flags: ['m', 'p', 's'],
      defaultFormat: 'bech32',
      formats: {
        legacy: {
          format: 'legacy',
          startsWith: '1',
          prefixTest: '[1-9a-zA-Z]',
          path: "m/44'/0",
          purpose: 44
        },
        bech32: {
          format: 'bech32',
          network: 'Bitcoin',
          startsWith: 'bc1q',
          prefixTest: '[0-9a-z]',
          path: "m/84'/0",
          purpose: 84
        }
      }
    };

    it('should return base config when no formats defined', () => {
      const configWithoutFormats: ChainConfig = {
        title: 'Ethereum',
        startsWith: '0x',
        prefixTest: '[0-9a-fA-F]',
        flags: ['m', 'p', 's']
      };

      const result = service.resolveChainFormat(configWithoutFormats);
      expect(result).toEqual(configWithoutFormats);
    });

    it('should use default format when no format specified', () => {
      const result = service.resolveChainFormat(baseConfig);
      
      expect((result as ResolvedChainConfig).format).toBe('bech32');
      expect(result.network).toBe('Bitcoin');
      expect(result.startsWith).toBe('bc1q');
      expect(result.prefixTest).toBe('[0-9a-z]');
      expect((result as ResolvedChainConfig).path).toBe("m/84'/0");
      expect((result as ResolvedChainConfig).purpose).toBe(84);
    });

    it('should use requested format when specified', () => {
      const result = service.resolveChainFormat(baseConfig, 'legacy');
      
      expect((result as ResolvedChainConfig).format).toBe('legacy');
      expect(result.network).toBe('Bitcoin-like');
      expect(result.startsWith).toBe('1');
      expect(result.prefixTest).toBe('[1-9a-zA-Z]');
      expect((result as ResolvedChainConfig).path).toBe("m/44'/0");
      expect((result as ResolvedChainConfig).purpose).toBe(44);
    });

    it('should use first format when no default specified', () => {
      const configWithoutDefault = { ...baseConfig };
      delete configWithoutDefault.defaultFormat;

      const result = service.resolveChainFormat(configWithoutDefault);
      
      // Should use first format (legacy, since object keys are ordered)
      expect((result as ResolvedChainConfig).format).toBe('legacy');
    });

    it('should throw error for invalid format', () => {
      expect(() => service.resolveChainFormat(baseConfig, 'invalid')).toThrow(
        "Format 'invalid' not available for chain. Available formats: legacy, bech32"
      );
    });

    it('should merge format-specific properties with base config', () => {
      const result = service.resolveChainFormat(baseConfig, 'bech32');
      
      // Should keep base properties not overridden by format
      expect(result.title).toBe('Bitcoin');
      expect(result.flags).toEqual(['m', 'p', 's']);
      
      // Should use format-specific properties
      expect(result.startsWith).toBe('bc1q');
      expect((result as ResolvedChainConfig).format).toBe('bech32');
      expect((result as ResolvedChainConfig).path).toBe("m/84'/0");
    });
  });

  describe('validateChainSupport', () => {
    it('should return true for supported chain', async () => {
      const mockConfig: ChainConfig = {
        title: 'Bitcoin',
        startsWith: 'bc1q',
        prefixTest: '[0-9a-z]',
        flags: ['m']
      };

      writeConfig('BTC', mockConfig);

      const result = await service.validateChainSupport('BTC');
      expect(result).toBe(true);
    });

    it('should return false for unsupported chain', async () => {
      const result = await service.validateChainSupport('INVALID');
      expect(result).toBe(false);
    });
  });

  describe('getAvailableFormats', () => {
    it('should return empty array for chain without formats', async () => {
      const mockConfig: ChainConfig = {
        title: 'Ethereum',
        startsWith: '0x',
        prefixTest: '[0-9a-fA-F]',
        flags: ['m']
      };

      writeConfig('ETH', mockConfig);

      const result = await service.getAvailableFormats('ETH');
      expect(result).toEqual([]);
    });

    it('should return format names for chain with formats', async () => {
      const mockConfig: ChainConfig = {
        title: 'Bitcoin',
        startsWith: 'bc1q',
        prefixTest: '[0-9a-z]',
        flags: ['m'],
        formats: {
          legacy: { format: 'legacy', startsWith: '1' },
          bech32: { format: 'bech32', startsWith: 'bc1q' }
        }
      };

      writeConfig('BTC', mockConfig);

      const result = await service.getAvailableFormats('BTC');
      expect(result).toEqual(['legacy', 'bech32']);
    });
  });

  describe('resolveFormat', () => {
    const mockConfig: ChainConfig = {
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

    beforeEach(() => {
      writeConfig('BTC', mockConfig);
    });

    it('should resolve with requested format', async () => {
      const result = await service.resolveFormat({
        chainId: 'BTC',
        format: 'legacy'
      });

      expect((result as ResolvedChainConfig).format).toBe('legacy');
      expect(result.startsWith).toBe('1');
    });

    it('should use default format when useDefaultOnNotFound is true', async () => {
      const result = await service.resolveFormat({
        chainId: 'BTC',
        format: 'invalid',
        useDefaultOnNotFound: true
      });

      expect((result as ResolvedChainConfig).format).toBe('bech32');
      expect(result.startsWith).toBe('bc1q');
    });

    it('should throw error for invalid format when useDefaultOnNotFound is false', async () => {
      await expect(service.resolveFormat({
        chainId: 'BTC',
        format: 'invalid',
        useDefaultOnNotFound: false
      })).rejects.toThrow("Format 'invalid' not available for chain");
    });
  });

  describe('resolveChainId', () => {
    beforeEach(() => {
      const configs: Record<string, ChainConfig> = {
        BTC: { title: 'Bitcoin', startsWith: 'bc1q', prefixTest: '[0-9a-z]', flags: ['m'] },
        ETH: { title: 'Ethereum', startsWith: '0x', prefixTest: '[0-9a-fA-F]', flags: ['m'] },
        ADA: { title: 'Cardano', startsWith: 'addr1', prefixTest: '[0-9a-z]', flags: ['m'] },
        SOL: { title: 'Solana', startsWith: '', prefixTest: '[1-9A-HJ-NP-Za-km-z]', flags: ['m'] },
        XRP: { title: 'XRP', startsWith: 'r', prefixTest: '[1-9A-HJ-NP-Za-km-z]', flags: ['m'] },
      };
      for (const [chain, config] of Object.entries(configs)) writeConfig(chain, config);
    });

    it('should return exact match for uppercase chain ID', async () => {
      const result = await service.resolveChainId('BTC');
      expect(result).toBe('BTC');
    });

    it('should resolve lowercase chain ID to uppercase', async () => {
      const result = await service.resolveChainId('btc');
      expect(result).toBe('BTC');
    });

    it('should resolve mixed case chain ID to uppercase', async () => {
      const result = await service.resolveChainId('Btc');
      expect(result).toBe('BTC');
    });

    it('should resolve chain aliases to canonical IDs', async () => {
      const testCases = [
        { input: 'bitcoin', expected: 'BTC' },
        { input: 'BITCOIN', expected: 'BTC' },
        { input: 'ethereum', expected: 'ETH' },
        { input: 'ETHEREUM', expected: 'ETH' },
        { input: 'cardano', expected: 'ADA' },
        { input: 'CARDANO', expected: 'ADA' },
        { input: 'solana', expected: 'SOL' },
        { input: 'SOLANA', expected: 'SOL' },
        { input: 'ripple', expected: 'XRP' },
        { input: 'RIPPLE', expected: 'XRP' }
      ];

      for (const testCase of testCases) {
        const result = await service.resolveChainId(testCase.input);
        expect(result).toBe(testCase.expected);
      }
    });

    it('should throw ChainNotSupportedError for unsupported chain', async () => {
      await expect(service.resolveChainId('INVALID')).rejects.toThrow('Chain "INVALID" is not supported');
    });

    it('should provide suggestions for similar chain names', async () => {
      await expect(service.resolveChainId('BT')).rejects.toThrow('Did you mean: BTC');
    });

    it('should provide multiple suggestions for ambiguous input', async () => {
      await expect(service.resolveChainId('A')).rejects.toThrow('Did you mean: ADA');
    });

    it('should handle partial matches correctly', async () => {
      await expect(service.resolveChainId('ETH123')).rejects.toThrow('Did you mean: ETH');
    });

    it('should prioritize exact matches over aliases', async () => {
      // If both BTC and BITCOIN existed as chain IDs, BTC should win
      const result = await service.resolveChainId('BTC');
      expect(result).toBe('BTC');
    });

    it('should handle empty input gracefully', async () => {
      await expect(service.resolveChainId('')).rejects.toThrow('Chain "" is not supported');
    });

    it('should handle whitespace input gracefully', async () => {
      await expect(service.resolveChainId('   ')).rejects.toThrow('Chain "   " is not supported');
    });
  });

  describe('findSimilarChains', () => {
    it('should find chains that start with input', async () => {
      const availableChains = ['BTC', 'ETH', 'ADA', 'SOL', 'XRP', 'LTC', 'DOGE'];
      const suggestions = (service as any).findSimilarChains('B', availableChains);
      expect(suggestions).toContain('BTC');
    });

    it('should find chains that contain input', async () => {
      const availableChains = ['BTC', 'ETH', 'ADA', 'SOL', 'XRP', 'LTC', 'DOGE'];
      const suggestions = (service as any).findSimilarChains('TC', availableChains);
      expect(suggestions).toContain('BTC');
      expect(suggestions).toContain('LTC');
    });

    it('should limit suggestions to top 3', async () => {
      const availableChains = ['BTC', 'ETH', 'ADA', 'SOL', 'XRP', 'LTC', 'DOGE', 'BCH', 'ETC'];
      const suggestions = (service as any).findSimilarChains('C', availableChains);
      expect(suggestions.length).toBeLessThanOrEqual(3);
    });

    it('should return empty array for no similar chains', async () => {
      const availableChains = ['BTC', 'ETH', 'ADA'];
      const suggestions = (service as any).findSimilarChains('ZZZZZ', availableChains);
      expect(suggestions).toEqual([]);
    });
  });

  describe('levenshteinDistance', () => {
    it('should calculate correct distance for identical strings', () => {
      const distance = (service as any).levenshteinDistance('BTC', 'BTC');
      expect(distance).toBe(0);
    });

    it('should calculate correct distance for completely different strings', () => {
      const distance = (service as any).levenshteinDistance('BTC', 'XYZ');
      expect(distance).toBe(3);
    });

    it('should calculate correct distance for similar strings', () => {
      const distance = (service as any).levenshteinDistance('BTC', 'BTG');
      expect(distance).toBe(1);
    });

    it('should handle empty strings', () => {
      const distance1 = (service as any).levenshteinDistance('', 'BTC');
      const distance2 = (service as any).levenshteinDistance('BTC', '');
      expect(distance1).toBe(3);
      expect(distance2).toBe(3);
    });
  });

  describe('getChainAliases', () => {
    it('should return correct aliases mapping', () => {
      const aliases = (service as any).getChainAliases();
      
      expect(aliases['BITCOIN']).toBe('BTC');
      expect(aliases['ETHEREUM']).toBe('ETH');
      expect(aliases['CARDANO']).toBe('ADA');
      expect(aliases['SOLANA']).toBe('SOL');
      expect(aliases['RIPPLE']).toBe('XRP');
      expect(aliases['LITECOIN']).toBe('LTC');
      expect(aliases['DOGECOIN']).toBe('DOGE');
    });

    it('should include common variations', () => {
      const aliases = (service as any).getChainAliases();
      
      expect(aliases['BSC']).toBe('BNB');
      expect(aliases['BINANCE SMART CHAIN']).toBe('BNB');
      expect(aliases['BITCOIN CASH']).toBe('BCH');
      expect(aliases['ETHEREUM CLASSIC']).toBe('ETC');
    });
  });

  describe('clearCache', () => {
    it('should clear both configuration and supported chains cache', async () => {
      const config: ChainConfig = {
        title: 'Bitcoin',
        startsWith: 'bc1q',
        prefixTest: '[0-9a-z]',
        flags: ['m'],
      };
      writeConfig('BTC', config);
      await expect(service.loadChainConfig('BTC')).resolves.toEqual(config);
      await expect(service.getAllSupportedChains()).resolves.toEqual(['BTC']);

      writeConfig('BTC', { ...config, title: 'Updated Bitcoin' });
      writeConfig('ETH', { ...config, title: 'Ethereum', startsWith: '0x' });
      service.clearCache();

      expect((await service.loadChainConfig('BTC')).title).toBe('Updated Bitcoin');
      await expect(service.getAllSupportedChains()).resolves.toEqual(['BTC', 'ETH']);
    });
  });
});
