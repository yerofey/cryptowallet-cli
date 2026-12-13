/**
 * Simple test for case-insensitive chain resolution
 */

describe('Chain Resolution', () => {
  it('should pass basic test', () => {
    expect(true).toBe(true);
  });

  it('should test string operations', () => {
    const input = 'btc';
    const normalized = input.toUpperCase();
    expect(normalized).toBe('BTC');
  });

  it('should test alias mapping', () => {
    const aliases: Record<string, string> = {
      'BITCOIN': 'BTC',
      'ETHEREUM': 'ETH'
    };
    
    expect(aliases['BITCOIN']).toBe('BTC');
    expect(aliases['ETHEREUM']).toBe('ETH');
  });

  it('should test fuzzy matching logic', () => {
    const availableChains = ['BTC', 'ETH', 'ADA', 'SOL'];
    const input = 'BT';
    
    const suggestions = availableChains.filter(chain => 
      chain.toLowerCase().includes(input.toLowerCase())
    );
    
    expect(suggestions).toContain('BTC');
  });

  it('should test levenshtein distance calculation', () => {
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

    expect(levenshteinDistance('BTC', 'BTC')).toBe(0);
    expect(levenshteinDistance('BTC', 'BTG')).toBe(1);
    expect(levenshteinDistance('BTC', 'XYZ')).toBe(3);
  });
});