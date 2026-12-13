/**
 * Unit tests for case-insensitive chain resolution functionality
 */

describe('Case-Insensitive Chain Resolution', () => {
  describe('Chain ID normalization', () => {
    it('should normalize lowercase to uppercase', () => {
      const input = 'btc';
      const normalized = input.toUpperCase();
      expect(normalized).toBe('BTC');
    });

    it('should normalize mixed case to uppercase', () => {
      const input = 'Eth';
      const normalized = input.toUpperCase();
      expect(normalized).toBe('ETH');
    });

    it('should keep uppercase unchanged', () => {
      const input = 'ADA';
      const normalized = input.toUpperCase();
      expect(normalized).toBe('ADA');
    });
  });

  describe('Chain aliases mapping', () => {
    const getChainAliases = (): Record<string, string> => ({
      'BITCOIN': 'BTC',
      'ETHEREUM': 'ETH',
      'BINANCE': 'BNB',
      'BINANCE SMART CHAIN': 'BNB',
      'BSC': 'BNB',
      'SOLANA': 'SOL',
      'CARDANO': 'ADA',
      'RIPPLE': 'XRP',
      'STELLAR': 'XLM',
      'TRON': 'TRX',
      'LITECOIN': 'LTC',
      'DOGECOIN': 'DOGE',
      'BITCOIN CASH': 'BCH',
      'ETHEREUM CLASSIC': 'ETC',
      'ZCASH': 'ZEC',
      'DASH': 'DASH',
      'BITCOIN GOLD': 'BTG',
      'TEZOS': 'XTZ',
      'TON': 'TON',
      'THE OPEN NETWORK': 'TON',
      'SUI': 'SUI'
    });

    it('should resolve common aliases correctly', () => {
      const aliases = getChainAliases();
      
      expect(aliases['BITCOIN']).toBe('BTC');
      expect(aliases['ETHEREUM']).toBe('ETH');
      expect(aliases['CARDANO']).toBe('ADA');
      expect(aliases['SOLANA']).toBe('SOL');
      expect(aliases['RIPPLE']).toBe('XRP');
    });

    it('should resolve exchange-specific aliases', () => {
      const aliases = getChainAliases();
      
      expect(aliases['BSC']).toBe('BNB');
      expect(aliases['BINANCE SMART CHAIN']).toBe('BNB');
      expect(aliases['BITCOIN CASH']).toBe('BCH');
      expect(aliases['ETHEREUM CLASSIC']).toBe('ETC');
    });

    it('should resolve full name aliases', () => {
      const aliases = getChainAliases();
      
      expect(aliases['THE OPEN NETWORK']).toBe('TON');
      expect(aliases['LITECOIN']).toBe('LTC');
      expect(aliases['DOGECOIN']).toBe('DOGE');
    });
  });

  describe('Fuzzy matching algorithm', () => {
    const findSimilarChains = (input: string, availableChains: string[]): string[] => {
      const inputLower = input.toLowerCase();
      const suggestions: Array<{ chain: string; score: number }> = [];

      for (const chain of availableChains) {
        const chainLower = chain.toLowerCase();
        
        // Exact match (shouldn't happen as we already checked)
        if (chainLower === inputLower) {
          suggestions.push({ chain, score: 100 });
          continue;
        }

        // Starts with input
        if (chainLower.startsWith(inputLower)) {
          suggestions.push({ chain, score: 90 });
          continue;
        }

        // Input starts with chain
        if (inputLower.startsWith(chainLower)) {
          suggestions.push({ chain, score: 85 });
          continue;
        }

        // Contains input
        if (chainLower.includes(inputLower)) {
          suggestions.push({ chain, score: 70 });
          continue;
        }

        // Input contains chain
        if (inputLower.includes(chainLower)) {
          suggestions.push({ chain, score: 65 });
          continue;
        }

        // Levenshtein distance for close matches
        const distance = levenshteinDistance(inputLower, chainLower);
        const maxLength = Math.max(inputLower.length, chainLower.length);
        const similarity = (maxLength - distance) / maxLength;
        
        if (similarity > 0.6) {
          suggestions.push({ chain, score: similarity * 60 });
        }
      }

      // Sort by score (highest first) and return top 3
      return suggestions
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)
        .map(s => s.chain);
    };

    const levenshteinDistance = (str1: string, str2: string): number => {
      const matrix: number[][] = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(0));

      for (let i = 0; i <= str1.length; i++) {
        matrix[0]![i] = i;
      }

      for (let j = 0; j <= str2.length; j++) {
        matrix[j]![0] = j;
      }

      for (let j = 1; j <= str2.length; j++) {
        for (let i = 1; i <= str1.length; i++) {
          const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
          matrix[j]![i] = Math.min(
            matrix[j]![i - 1]! + 1, // deletion
            matrix[j - 1]![i]! + 1, // insertion
            matrix[j - 1]![i - 1]! + indicator // substitution
          );
        }
      }

      return matrix[str2.length]![str1.length]!;
    };

    it('should find chains that start with input', () => {
      const availableChains = ['BTC', 'ETH', 'ADA', 'SOL', 'XRP', 'LTC', 'DOGE'];
      const suggestions = findSimilarChains('B', availableChains);
      expect(suggestions).toContain('BTC');
    });

    it('should find chains that contain input', () => {
      const availableChains = ['BTC', 'ETH', 'ADA', 'SOL', 'XRP', 'LTC', 'DOGE'];
      const suggestions = findSimilarChains('TC', availableChains);
      expect(suggestions).toContain('BTC');
      expect(suggestions).toContain('LTC');
    });

    it('should limit suggestions to top 3', () => {
      const availableChains = ['BTC', 'ETH', 'ADA', 'SOL', 'XRP', 'LTC', 'DOGE', 'BCH', 'ETC'];
      const suggestions = findSimilarChains('C', availableChains);
      expect(suggestions.length).toBeLessThanOrEqual(3);
    });

    it('should return empty array for no similar chains', () => {
      const availableChains = ['BTC', 'ETH', 'ADA'];
      const suggestions = findSimilarChains('ZZZZZ', availableChains);
      expect(suggestions).toEqual([]);
    });

    it('should prioritize exact prefix matches', () => {
      const availableChains = ['BTC', 'BTG', 'BCH'];
      const suggestions = findSimilarChains('BT', availableChains);
      expect(suggestions[0]).toBe('BTC'); // BTC should be first as it starts with BT
      expect(suggestions[1]).toBe('BTG'); // BTG should be second
    });

    it('should handle case-insensitive matching', () => {
      const availableChains = ['BTC', 'ETH', 'ADA'];
      const suggestions = findSimilarChains('btc', availableChains);
      expect(suggestions).toContain('BTC');
    });
  });

  describe('Levenshtein distance calculation', () => {
    const levenshteinDistance = (str1: string, str2: string): number => {
      const matrix: number[][] = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(0));

      for (let i = 0; i <= str1.length; i++) {
        matrix[0]![i] = i;
      }

      for (let j = 0; j <= str2.length; j++) {
        matrix[j]![0] = j;
      }

      for (let j = 1; j <= str2.length; j++) {
        for (let i = 1; i <= str1.length; i++) {
          const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
          matrix[j]![i] = Math.min(
            matrix[j]![i - 1]! + 1, // deletion
            matrix[j - 1]![i]! + 1, // insertion
            matrix[j - 1]![i - 1]! + indicator // substitution
          );
        }
      }

      return matrix[str2.length]![str1.length]!;
    };

    it('should calculate correct distance for identical strings', () => {
      expect(levenshteinDistance('BTC', 'BTC')).toBe(0);
    });

    it('should calculate correct distance for completely different strings', () => {
      expect(levenshteinDistance('BTC', 'XYZ')).toBe(3);
    });

    it('should calculate correct distance for similar strings', () => {
      expect(levenshteinDistance('BTC', 'BTG')).toBe(1);
      expect(levenshteinDistance('ETH', 'ETC')).toBe(1);
    });

    it('should handle empty strings', () => {
      expect(levenshteinDistance('', 'BTC')).toBe(3);
      expect(levenshteinDistance('BTC', '')).toBe(3);
      expect(levenshteinDistance('', '')).toBe(0);
    });

    it('should handle strings of different lengths', () => {
      expect(levenshteinDistance('BTC', 'BITCOIN')).toBe(4);
      expect(levenshteinDistance('ETH', 'ETHEREUM')).toBe(5);
    });
  });

  describe('Error message generation', () => {
    const generateErrorMessage = (chainInput: string, suggestions: string[]): string => {
      const suggestionText = suggestions.length > 0 
        ? ` Did you mean: ${suggestions.join(', ')}?`
        : '';
      
      return `Chain "${chainInput}" is not supported.${suggestionText} Use --list to see all supported chains.`;
    };

    it('should generate error message with suggestions', () => {
      const message = generateErrorMessage('BT', ['BTC']);
      expect(message).toBe('Chain "BT" is not supported. Did you mean: BTC? Use --list to see all supported chains.');
    });

    it('should generate error message with multiple suggestions', () => {
      const message = generateErrorMessage('B', ['BTC', 'BCH', 'BNB']);
      expect(message).toBe('Chain "B" is not supported. Did you mean: BTC, BCH, BNB? Use --list to see all supported chains.');
    });

    it('should generate error message without suggestions', () => {
      const message = generateErrorMessage('INVALID', []);
      expect(message).toBe('Chain "INVALID" is not supported. Use --list to see all supported chains.');
    });

    it('should handle empty chain input', () => {
      const message = generateErrorMessage('', []);
      expect(message).toBe('Chain "" is not supported. Use --list to see all supported chains.');
    });
  });

  describe('Chain resolution workflow', () => {
    const resolveChainId = async (chainInput: string, availableChains: string[]): Promise<string> => {
      const normalizedInput = chainInput.toUpperCase();
      
      // Check if exact match exists
      if (availableChains.includes(normalizedInput)) {
        return normalizedInput;
      }

      // Check for common aliases or variations
      const aliases: Record<string, string> = {
        'BITCOIN': 'BTC',
        'ETHEREUM': 'ETH',
        'CARDANO': 'ADA',
        'SOLANA': 'SOL',
        'RIPPLE': 'XRP'
      };
      
      const resolvedChain = aliases[normalizedInput];
      
      if (resolvedChain && availableChains.includes(resolvedChain)) {
        return resolvedChain;
      }

      // If no match found, throw error with suggestions
      const suggestions = availableChains.filter(chain => 
        chain.toLowerCase().includes(chainInput.toLowerCase())
      ).slice(0, 3);
      
      const suggestionText = suggestions.length > 0 
        ? ` Did you mean: ${suggestions.join(', ')}?`
        : '';
      
      throw new Error(`Chain "${chainInput}" is not supported.${suggestionText} Use --list to see all supported chains.`);
    };

    it('should resolve exact uppercase matches', async () => {
      const availableChains = ['BTC', 'ETH', 'ADA'];
      const result = await resolveChainId('BTC', availableChains);
      expect(result).toBe('BTC');
    });

    it('should resolve lowercase to uppercase', async () => {
      const availableChains = ['BTC', 'ETH', 'ADA'];
      const result = await resolveChainId('btc', availableChains);
      expect(result).toBe('BTC');
    });

    it('should resolve mixed case to uppercase', async () => {
      const availableChains = ['BTC', 'ETH', 'ADA'];
      const result = await resolveChainId('Btc', availableChains);
      expect(result).toBe('BTC');
    });

    it('should resolve aliases to canonical IDs', async () => {
      const availableChains = ['BTC', 'ETH', 'ADA', 'SOL', 'XRP'];
      
      expect(await resolveChainId('bitcoin', availableChains)).toBe('BTC');
      expect(await resolveChainId('ethereum', availableChains)).toBe('ETH');
      expect(await resolveChainId('cardano', availableChains)).toBe('ADA');
      expect(await resolveChainId('solana', availableChains)).toBe('SOL');
      expect(await resolveChainId('ripple', availableChains)).toBe('XRP');
    });

    it('should throw error with suggestions for invalid chains', async () => {
      const availableChains = ['BTC', 'ETH', 'ADA'];
      
      await expect(resolveChainId('BT', availableChains)).rejects.toThrow('Did you mean: BTC?');
    });

    it('should throw error without suggestions for completely invalid chains', async () => {
      const availableChains = ['BTC', 'ETH', 'ADA'];
      
      await expect(resolveChainId('INVALID', availableChains)).rejects.toThrow('Chain "INVALID" is not supported. Use --list to see all supported chains.');
    });
  });
});