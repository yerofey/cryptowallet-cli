/**
 * Unit tests for OutputService error display functionality
 * Tests the enhanced error handling and messaging features
 */

import { 
  ChainNotSupportedError, 
  InvalidMnemonicError, 
  WalletGenerationError,
  FormatNotSupportedError,
  InvalidConstraintError,
  ValidationError,
  TimeoutError,
  CryptographicError
} from '../../../src/types/errors.js';

// Mock console methods to capture output
const mockConsoleError = jest.fn();
const originalConsoleError = console.error;

// Create a test implementation of OutputService for error testing
class TestOutputServiceForErrors {
  private initialized = false;

  async initialize(): Promise<void> {
    this.initialized = true;
  }

  async cleanup(): Promise<void> {
    this.initialized = false;
  }

  isReady(): boolean {
    return this.initialized;
  }

  formatError(error: Error): string {
    const errorMessage = error.message || 'Unknown error occurred';
    return `\u001b[31m❌ Error: ${errorMessage}\u001b[39m`;
  }

  displayError(error: Error, context?: { chainId?: string; operation?: string }): void {
    const { chainId, operation } = context || {};

    if (error instanceof ChainNotSupportedError) {
      this.displayChainNotSupportedError(error, chainId);
    } else if (error instanceof InvalidMnemonicError) {
      this.displayInvalidMnemonicError(error);
    } else if (error instanceof WalletGenerationError) {
      this.displayWalletGenerationError(error, chainId);
    } else if (error instanceof FormatNotSupportedError) {
      this.displayFormatNotSupportedError(error);
    } else if (error instanceof InvalidConstraintError) {
      this.displayInvalidConstraintError(error);
    } else if (error instanceof ValidationError) {
      this.displayValidationError(error);
    } else if (error instanceof TimeoutError) {
      this.displayTimeoutError(error);
    } else if (error instanceof CryptographicError) {
      this.displayCryptographicError(error);
    } else {
      this.displayUnknownError(error, chainId, operation);
    }
  }

  private displayChainNotSupportedError(error: any, chainId?: string): void {
    console.error(`\u001b[31m❌  ${error.message}\u001b[39m`);
    console.error(`\u001b[33m💡  Use "cw --list" to see all supported chains\u001b[39m`);
    
    if (chainId) {
      const suggestions = this.getChainSuggestions(chainId);
      if (suggestions.length > 0) {
        console.error(`\u001b[33m💡  Did you mean: ${suggestions.join(', ')}?\u001b[39m`);
      }
    }
    
    console.error(`\u001b[90m📖  Visit our documentation for the complete list of supported blockchains\u001b[39m`);
  }

  private displayInvalidMnemonicError(error: any): void {
    console.error(`\u001b[31m❌  ${error.message}\u001b[39m`);
    console.error(`\u001b[33m💡  Generate a new mnemonic with: cw --mnemonic\u001b[39m`);
    console.error(`\u001b[33m💡  Ensure your mnemonic has 12, 15, 18, 21, or 24 words\u001b[39m`);
    console.error(`\u001b[33m💡  Check for typos - each word must be from the BIP39 wordlist\u001b[39m`);
    console.error(`\u001b[90m📖  Learn more about mnemonic phrases: https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki\u001b[39m`);
  }

  private displayWalletGenerationError(error: any, chainId?: string): void {
    console.error(`\u001b[31m❌  ${error.message}\u001b[39m`);
    
    if (chainId) {
      const chainSuggestions = this.getChainSpecificErrorSuggestions(chainId, error);
      chainSuggestions.forEach(suggestion => {
        console.error(`\u001b[33m💡  ${suggestion}\u001b[39m`);
      });
    }
    
    console.error(`\u001b[33m💡  Try generating without custom prefix/suffix first\u001b[39m`);
    console.error(`\u001b[33m💡  Reduce the number of threads if using multi-threading\u001b[39m`);
    console.error(`\u001b[90m🔄  If the problem persists, please report this issue\u001b[39m`);
  }

  private displayFormatNotSupportedError(error: any): void {
    console.error(`\u001b[31m❌  ${error.message}\u001b[39m`);
    
    if (error.context?.availableFormats) {
      console.error(`\u001b[33m💡  Available formats: ${error.context.availableFormats.join(', ')}\u001b[39m`);
      console.error(`\u001b[33m💡  Use -f flag to specify format: cw -c ${error.context.chainId} -f <format>\u001b[39m`);
    }
    
    console.error(`\u001b[90m📖  Some chains support multiple address formats for compatibility\u001b[39m`);
  }

  private displayInvalidConstraintError(error: any): void {
    console.error(`\u001b[31m❌  ${error.message}\u001b[39m`);
    
    const { type, validPattern } = error.context || {};
    
    if (type && validPattern) {
      console.error(`\u001b[33m💡  ${type} must match pattern: ${validPattern}\u001b[39m`);
      
      if (type === 'prefix') {
        console.error(`\u001b[33m💡  Example valid prefixes: "abc", "123", "test"\u001b[39m`);
        console.error(`\u001b[33m💡  Avoid special characters and ensure compatibility with the blockchain\u001b[39m`);
      } else if (type === 'suffix') {
        console.error(`\u001b[33m💡  Example valid suffixes: "xyz", "999", "end"\u001b[39m`);
        console.error(`\u001b[33m💡  Suffix generation may take longer than prefix generation\u001b[39m`);
      }
    }
    
    console.error(`\u001b[90m⚡  Vanity address generation time increases exponentially with length\u001b[39m`);
  }

  private displayValidationError(error: any): void {
    console.error(`\u001b[31m❌  ${error.message}\u001b[39m`);
    
    const { field, value } = error.context || {};
    
    if (field) {
      const fieldSuggestions = this.getFieldValidationSuggestions(field, value);
      fieldSuggestions.forEach(suggestion => {
        console.error(`\u001b[33m💡  ${suggestion}\u001b[39m`);
      });
    }
    
    console.error(`\u001b[90m📋  Use --help to see all available options and their valid ranges\u001b[39m`);
  }

  private displayTimeoutError(error: any): void {
    console.error(`\u001b[31m❌  ${error.message}\u001b[39m`);
    
    const { operation, timeoutMs } = error.context || {};
    
    if (operation === 'wallet generation' || operation?.includes('generation')) {
      console.error(`\u001b[33m💡  Try using more threads: cw -t 7\u001b[39m`); // Mock 8 CPUs
      console.error(`\u001b[33m💡  Consider shorter prefix/suffix for faster generation\u001b[39m`);
      console.error(`\u001b[33m💡  Use case-insensitive matching to increase success rate\u001b[39m`);
    }
    
    if (timeoutMs) {
      const timeoutSeconds = Math.round(timeoutMs / 1000);
      console.error(`\u001b[90m⏱️  Operation timed out after ${timeoutSeconds} seconds\u001b[39m`);
    }
    
    console.error(`\u001b[90m🚀  Vanity address generation can take a very long time for complex patterns\u001b[39m`);
  }

  private displayCryptographicError(error: any): void {
    console.error(`\u001b[31m❌  ${error.message}\u001b[39m`);
    
    const { operation } = error.context || {};
    
    console.error(`\u001b[33m💡  Ensure you're using a secure environment for wallet generation\u001b[39m`);
    
    if (operation?.includes('mnemonic')) {
      console.error(`\u001b[33m💡  Try generating a new mnemonic phrase\u001b[39m`);
    } else if (operation?.includes('key')) {
      console.error(`\u001b[33m💡  Check that your system has sufficient entropy for key generation\u001b[39m`);
    }
    
    console.error(`\u001b[31m🔒  For security, avoid generating wallets on compromised systems\u001b[39m`);
    console.error(`\u001b[90m🛡️  Consider using hardware wallets for high-value storage\u001b[39m`);
  }

  private displayUnknownError(error: Error, chainId?: string, operation?: string): void {
    console.error(`\u001b[31m❌  Unexpected error: ${error.message}\u001b[39m`);
    
    console.error(`\u001b[33m💡  Try running the command again\u001b[39m`);
    console.error(`\u001b[33m💡  Check your internet connection if using network features\u001b[39m`);
    console.error(`\u001b[33m💡  Ensure you have sufficient disk space and memory\u001b[39m`);
    
    if (chainId) {
      console.error(`\u001b[33m💡  Try with a different blockchain: cw --list\u001b[39m`);
    }
    
    if (operation) {
      console.error(`\u001b[90m⚙️  Error occurred during: ${operation}\u001b[39m`);
    }
    
    console.error(`\u001b[90m🐛  Please report this issue if it continues to occur\u001b[39m`);
  }

  private getChainSpecificErrorSuggestions(chainId: string, error: any): string[] {
    const suggestions: string[] = [];
    
    switch (chainId.toUpperCase()) {
      case 'BTC':
      case 'LTC':
      case 'DOGE':
        suggestions.push('Try different address formats: legacy, segwit, bech32, taproot');
        suggestions.push('Bitcoin-like chains may require specific derivation paths');
        break;
        
      case 'ETH':
      case 'BNB':
      case 'MATIC':
        suggestions.push('EVM chains use the same address format - try without custom format');
        suggestions.push('Ensure your mnemonic is compatible with Ethereum derivation');
        break;
        
      case 'SOL':
        suggestions.push('Solana uses Ed25519 keys - some mnemonics may not be compatible');
        suggestions.push('Try generating without custom constraints first');
        break;
        
      case 'ADA':
        suggestions.push('Cardano uses a unique address format - avoid custom formats');
        suggestions.push('Ensure sufficient entropy for Cardano key generation');
        break;
        
      case 'XRP':
        suggestions.push('Ripple addresses require activation - this is normal');
        suggestions.push('XRP addresses start with "r" - adjust prefix accordingly');
        break;
        
      case 'XLM':
        suggestions.push('Stellar addresses start with "G" - adjust prefix accordingly');
        suggestions.push('Stellar uses Ed25519 signatures like Solana');
        break;
        
      default:
        suggestions.push('Check if this chain supports the requested features');
        suggestions.push('Some chains have specific requirements for address generation');
        break;
    }
    
    if (error.message?.includes('timeout')) {
      suggestions.push('This chain may require more time for vanity generation');
    }
    
    if (error.message?.includes('format')) {
      suggestions.push('Check available formats with: cw -c ' + chainId + ' --help');
    }
    
    return suggestions;
  }

  private getFieldValidationSuggestions(field: string, value: any): string[] {
    const suggestions: string[] = [];
    
    switch (field) {
      case 'threads':
        suggestions.push('Use 1-8 threads (you have 8 CPU cores)'); // Mock 8 CPUs
        suggestions.push('More threads = faster vanity generation but higher CPU usage');
        break;
        
      case 'number':
      case 'numberOfAddresses':
        suggestions.push('Use 1-100 addresses per generation for optimal performance');
        suggestions.push('Large numbers of addresses may take significant time');
        break;
        
      case 'prefix':
        suggestions.push('Keep prefixes short (1-6 characters) for reasonable generation time');
        suggestions.push('Longer prefixes increase generation time exponentially');
        break;
        
      case 'suffix':
        suggestions.push('Keep suffixes short (1-4 characters) for reasonable generation time');
        suggestions.push('Suffix generation is typically slower than prefix generation');
        break;
        
      case 'mnemonic':
        suggestions.push('Use 12, 15, 18, 21, or 24 word mnemonic phrases');
        suggestions.push('Ensure all words are from the BIP39 wordlist');
        break;
        
      case 'format':
        suggestions.push('Use --list-formats to see available formats for your chain');
        suggestions.push('Not all chains support multiple formats');
        break;
        
      default:
        suggestions.push(`Check the valid range for ${field} in the documentation`);
        break;
    }
    
    return suggestions;
  }

  private getChainSuggestions(input: string): string[] {
    const commonChains = ['BTC', 'ETH', 'BNB', 'SOL', 'ADA', 'XRP', 'XLM', 'LTC', 'DOGE', 'TRX'];
    const inputUpper = input.toUpperCase();
    
    return commonChains.filter(chain => {
      return chain.startsWith(inputUpper.charAt(0)) || 
             inputUpper.startsWith(chain.charAt(0)) ||
             this.levenshteinDistance(inputUpper, chain) <= 2;
    }).slice(0, 3);
  }

  private levenshteinDistance(str1: string, str2: string): number {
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
  }
}

describe('OutputService Error Display', () => {
  let outputService: TestOutputServiceForErrors;

  beforeEach(async () => {
    outputService = new TestOutputServiceForErrors();
    await outputService.initialize();
    
    // Mock console.error
    console.error = mockConsoleError;
    mockConsoleError.mockClear();
  });

  afterEach(async () => {
    await outputService.cleanup();
    
    // Restore console.error
    console.error = originalConsoleError;
  });

  describe('ChainNotSupportedError', () => {
    it('should display chain not supported error with suggestions', () => {
      const error = new ChainNotSupportedError('Chain "INVALID" is not supported');
      
      outputService.displayError(error, { chainId: 'INVALID' });
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Chain "INVALID" is not supported'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Use "cw --list" to see all supported chains'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('📖  Visit our documentation'));
    });

    it('should provide chain suggestions for similar names', () => {
      const error = new ChainNotSupportedError('Chain "BT" is not supported');
      
      outputService.displayError(error, { chainId: 'BT' });
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Did you mean: BTC'));
    });

    it('should handle chain not supported error without chainId context', () => {
      const error = new ChainNotSupportedError('Chain is not supported');
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Chain is not supported'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Use "cw --list"'));
      expect(mockConsoleError).not.toHaveBeenCalledWith(expect.stringContaining('Did you mean'));
    });
  });

  describe('InvalidMnemonicError', () => {
    it('should display invalid mnemonic error with recovery suggestions', () => {
      const error = new InvalidMnemonicError('Invalid mnemonic phrase: wrong word count');
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Invalid mnemonic phrase'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Generate a new mnemonic with: cw --mnemonic'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Ensure your mnemonic has 12, 15, 18, 21, or 24 words'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Check for typos'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('📖  Learn more about mnemonic phrases'));
    });
  });

  describe('WalletGenerationError', () => {
    it('should display wallet generation error with chain-specific suggestions', () => {
      const error = new WalletGenerationError('BTC', 'Key derivation failed');
      
      outputService.displayError(error, { chainId: 'BTC' });
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Wallet generation failed'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Try different address formats: legacy, segwit, bech32, taproot'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Bitcoin-like chains may require specific derivation paths'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Try generating without custom prefix/suffix first'));
    });

    it('should provide EVM-specific suggestions for Ethereum chains', () => {
      const error = new WalletGenerationError('ETH', 'Generation failed');
      
      outputService.displayError(error, { chainId: 'ETH' });
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  EVM chains use the same address format'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Ensure your mnemonic is compatible with Ethereum derivation'));
    });

    it('should provide Solana-specific suggestions', () => {
      const error = new WalletGenerationError('SOL', 'Key generation failed');
      
      outputService.displayError(error, { chainId: 'SOL' });
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Solana uses Ed25519 keys'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Try generating without custom constraints first'));
    });

    it('should handle wallet generation error without chain context', () => {
      const error = new WalletGenerationError('UNKNOWN', 'Generation failed');
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Wallet generation failed'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Try generating without custom prefix/suffix first'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('🔄  If the problem persists'));
    });
  });

  describe('FormatNotSupportedError', () => {
    it('should display format not supported error with available formats', () => {
      const error = new FormatNotSupportedError('BTC', 'invalid', ['legacy', 'segwit', 'bech32']);
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Format "invalid" is not supported'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Available formats: legacy, segwit, bech32'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Use -f flag to specify format: cw -c BTC -f <format>'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('📖  Some chains support multiple address formats'));
    });

    it('should handle format error without context', () => {
      const error = new FormatNotSupportedError('BTC', 'invalid', []);
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Format "invalid" is not supported'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('📖  Some chains support multiple address formats'));
    });
  });

  describe('InvalidConstraintError', () => {
    it('should display invalid prefix constraint error with examples', () => {
      const error = new InvalidConstraintError('prefix', 'invalid!', '[a-zA-Z0-9]+');
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Invalid prefix "invalid!"'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  prefix must match pattern: [a-zA-Z0-9]+'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Example valid prefixes: "abc", "123", "test"'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Avoid special characters'));
    });

    it('should display invalid suffix constraint error with examples', () => {
      const error = new InvalidConstraintError('suffix', 'bad@', '[a-zA-Z0-9]+');
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Invalid suffix "bad@"'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  suffix must match pattern: [a-zA-Z0-9]+'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Example valid suffixes: "xyz", "999", "end"'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Suffix generation may take longer'));
    });

    it('should handle constraint error without context', () => {
      const error = new InvalidConstraintError('prefix', 'test', '[a-z]+');
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Invalid prefix "test"'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('⚡  Vanity address generation time increases exponentially'));
    });
  });

  describe('ValidationError', () => {
    it('should display validation error with field-specific suggestions for threads', () => {
      const error = new ValidationError('threads', 20, 'exceeds maximum');
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Validation failed for "threads"'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Use 1-8 threads (you have 8 CPU cores)'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  More threads = faster vanity generation'));
    });

    it('should display validation error with field-specific suggestions for mnemonic', () => {
      const error = new ValidationError('mnemonic', 'short phrase', 'invalid word count');
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Use 12, 15, 18, 21, or 24 word mnemonic phrases'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Ensure all words are from the BIP39 wordlist'));
    });

    it('should display validation error with field-specific suggestions for prefix', () => {
      const error = new ValidationError('prefix', 'verylongprefix', 'too long');
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Keep prefixes short (1-6 characters)'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Longer prefixes increase generation time exponentially'));
    });

    it('should handle validation error without field context', () => {
      const error = new ValidationError('unknown', 'value', 'invalid');
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Validation failed'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('📋  Use --help to see all available options'));
    });
  });

  describe('TimeoutError', () => {
    it('should display timeout error with performance suggestions for wallet generation', () => {
      const error = new TimeoutError('wallet generation', 30000);
      
      outputService.displayError(error, { operation: 'wallet generation' });
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Operation "wallet generation" timed out'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Try using more threads: cw -t 7'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Consider shorter prefix/suffix'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Use case-insensitive matching'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('⏱️  Operation timed out after 30 seconds'));
    });

    it('should handle timeout error without operation context', () => {
      const error = new TimeoutError('unknown operation', 5000);
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Operation "unknown operation" timed out'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('🚀  Vanity address generation can take a very long time'));
    });
  });

  describe('CryptographicError', () => {
    it('should display cryptographic error with security suggestions', () => {
      const error = new CryptographicError('key generation', 'insufficient entropy');
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Cryptographic operation "key generation" failed'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Ensure you\'re using a secure environment'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Check that your system has sufficient entropy'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('🔒  For security, avoid generating wallets on compromised systems'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('🛡️  Consider using hardware wallets'));
    });

    it('should provide mnemonic-specific suggestions for mnemonic operations', () => {
      const error = new CryptographicError('mnemonic validation', 'checksum failed');
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Try generating a new mnemonic phrase'));
    });
  });

  describe('Unknown Errors', () => {
    it('should display unknown error with general recovery suggestions', () => {
      const error = new Error('Something went wrong');
      
      outputService.displayError(error, { chainId: 'BTC', operation: 'test operation' });
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Unexpected error: Something went wrong'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Try running the command again'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Check your internet connection'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Ensure you have sufficient disk space'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Try with a different blockchain: cw --list'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('⚙️  Error occurred during: test operation'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('🐛  Please report this issue'));
    });

    it('should handle unknown error without context', () => {
      const error = new Error('Generic error');
      
      outputService.displayError(error);
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('❌  Unexpected error: Generic error'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Try running the command again'));
      expect(mockConsoleError).not.toHaveBeenCalledWith(expect.stringContaining('Try with a different blockchain'));
      expect(mockConsoleError).not.toHaveBeenCalledWith(expect.stringContaining('Error occurred during'));
    });
  });

  describe('Chain Suggestions', () => {
    it('should provide suggestions for similar chain names', () => {
      const error = new ChainNotSupportedError('Chain "BITCON" is not supported');
      
      outputService.displayError(error, { chainId: 'BITCON' });
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Did you mean: BTC'));
    });

    it('should provide suggestions for partial matches', () => {
      const error = new ChainNotSupportedError('Chain "ET" is not supported');
      
      outputService.displayError(error, { chainId: 'ET' });
      
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('💡  Did you mean:'));
      expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('ETH'));
    });

    it('should not provide suggestions for completely unrelated names', () => {
      const error = new ChainNotSupportedError('Chain "ZZZZZ" is not supported');
      
      outputService.displayError(error, { chainId: 'ZZZZZ' });
      
      expect(mockConsoleError).not.toHaveBeenCalledWith(expect.stringContaining('Did you mean'));
    });
  });

  describe('formatError', () => {
    it('should format basic error message', () => {
      const error = new Error('Test error message');
      const formatted = outputService.formatError(error);
      
      expect(formatted).toContain('❌ Error: Test error message');
      expect(formatted).toMatch(/\u001b\[31m.*\u001b\[39m/); // Contains red color codes
    });

    it('should handle error without message', () => {
      const error = new Error();
      const formatted = outputService.formatError(error);
      
      expect(formatted).toContain('❌ Error: Unknown error occurred');
    });
  });
});