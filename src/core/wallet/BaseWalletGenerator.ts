/**
 * Abstract base class for all wallet generators
 */

import { WalletAddress, WalletResult, WalletGenerationOptions, WalletValidationResult, GenerationStats } from '../../types/wallet.js';
import { ChainConfig } from '../../types/chain.js';
import { GeneratorCapabilities } from '../../types/generators.js';
import { validateWalletGenerationOptions, validateConstraintCharacters } from '../../utils/validation.js';
import { generateMnemonic, validateMnemonic } from '../../utils/crypto.js';

/**
 * Abstract base wallet generator that all blockchain-specific generators must extend
 */
export abstract class BaseWalletGenerator {
  /** Chain identifier this generator supports */
  public abstract readonly chainId: string;
  
  /** Chain configuration */
  protected readonly chainConfig: ChainConfig;

  constructor(chainConfig: ChainConfig) {
    this.chainConfig = chainConfig;
  }

  /**
   * Generate a wallet for this blockchain
   * @param options Generation options
   * @returns Promise resolving to wallet result
   */
  public abstract generateWallet(options: WalletGenerationOptions): Promise<WalletResult>;

  /**
   * Generate a single address with private key
   * @param mnemonic Mnemonic phrase to use
   * @param index Address index for HD wallets
   * @param format Address format (optional)
   * @returns Promise resolving to address data
   */
  protected abstract generateAddress(
    mnemonic: string,
    index: number,
    format?: string
  ): Promise<Omit<WalletAddress, 'index'>>;

  /**
   * Validate a mnemonic phrase for this blockchain
   * @param mnemonic Mnemonic phrase to validate
   * @returns Whether the mnemonic is valid
   */
  public validateMnemonic(mnemonic: string): boolean {
    return validateMnemonic(mnemonic);
  }

  /**
   * Get supported features for this generator
   * @returns Array of supported feature flags
   */
  public abstract getSupportedFeatures(): string[];

  /**
   * Get generator capabilities
   * @returns Capabilities object
   */
  public getCapabilities(): GeneratorCapabilities {
    const features = this.getSupportedFeatures();
    
    return {
      supportsMnemonic: features.includes('m'),
      supportsMultipleAddresses: features.includes('n'),
      supportsPrefix: features.includes('p'),
      supportsSuffix: features.includes('s'),
      supportsFormats: features.includes('f'),
      availableFormats: this.getAvailableFormats(),
      supportedMnemonicLengths: [12, 15, 18, 21, 24],
    };
  }

  /**
   * Check if this generator supports a specific format
   * @param format Format to check
   * @returns Whether the format is supported
   */
  public supportsFormat(format?: string): boolean {
    if (!format) {
      return true; // No format specified means use default
    }
    
    if (!this.chainConfig.formats) {
      return format === this.chainConfig.defaultFormat;
    }
    return Object.keys(this.chainConfig.formats).includes(format) || 
           format === this.chainConfig.defaultFormat;
  }

  /**
   * Get available formats for this chain
   * @returns Array of available format names
   */
  public getAvailableFormats(): string[] {
    if (!this.chainConfig.formats) {
      return this.chainConfig.defaultFormat ? [this.chainConfig.defaultFormat] : [];
    }
    return Object.keys(this.chainConfig.formats);
  }

  /**
   * Validate wallet generation options
   * @param options Options to validate
   * @returns Validation result
   */
  protected validateOptions(options: WalletGenerationOptions): WalletValidationResult {
    const validation = validateWalletGenerationOptions(options, this.chainConfig);
    
    // Additional chain-specific validation
    if (options.chainId !== this.chainId) {
      validation.errors.push(`Chain ID mismatch: expected ${this.chainId}, got ${options.chainId}`);
    }

    const result: WalletValidationResult = {
      isValid: validation.errors.length === 0,
      details: {
        mnemonicValid: options.mnemonic ? this.validateMnemonic(options.mnemonic) : true,
        addressesValid: true, // Will be validated during generation
        privateKeysValid: true, // Will be validated during generation
      },
    };
    
    if (validation.errors.length > 0) {
      result.error = validation.errors.join('; ');
    }
    
    return result;
  }

  /**
   * Generate a mnemonic phrase
   * @param length Mnemonic length in words
   * @returns Generated mnemonic phrase
   */
  protected generateMnemonic(length: 12 | 15 | 18 | 21 | 24 = 12): string {
    return generateMnemonic({ length });
  }

  /**
   * Check if an address matches the prefix constraint
   * @param address Address to check
   * @param prefix Desired prefix
   * @param caseSensitive Whether matching is case-sensitive
   * @returns Whether the address matches
   */
  protected matchesPrefix(address: string, prefix: string, caseSensitive: boolean = false): boolean {
    if (!prefix) return true;
    
    const startsWithSymbols = this.chainConfig.startsWith.split('|');
    return startsWithSymbols.some(symbol => {
      const fullPrefix = `${symbol}${prefix}`;
      return caseSensitive 
        ? address.startsWith(fullPrefix)
        : address.toUpperCase().startsWith(fullPrefix.toUpperCase());
    });
  }

  /**
   * Check if an address matches the suffix constraint
   * @param address Address to check
   * @param suffix Desired suffix
   * @param caseSensitive Whether matching is case-sensitive
   * @returns Whether the address matches
   */
  protected matchesSuffix(address: string, suffix: string, caseSensitive: boolean = false): boolean {
    if (!suffix) return true;
    
    return caseSensitive 
      ? address.endsWith(suffix)
      : address.toUpperCase().endsWith(suffix.toUpperCase());
  }

  /**
   * Validate constraint characters against chain rules
   * @param constraint Prefix or suffix to validate
   * @returns Validation result
   */
  protected validateConstraint(constraint: string): {
    isValid: boolean;
    invalidChars: string[];
  } {
    return validateConstraintCharacters(constraint, this.chainConfig);
  }

  /**
   * Generate wallet with constraints (vanity address generation)
   * @param options Generation options with constraints
   * @returns Promise resolving to wallet result with generation stats
   */
  protected async generateWithConstraints(
    options: WalletGenerationOptions
  ): Promise<WalletResult & { stats?: GenerationStats }> {
    const startTime = Date.now();
    let attempts = 0;
    const maxAttempts = 1000000; // Prevent infinite loops

    const hasPrefix = options.prefix && options.prefix.length > 0;
    const hasSuffix = options.suffix && options.suffix.length > 0;

    if (!hasPrefix && !hasSuffix) {
      // No constraints, generate normally
      return await this.generateWallet(options);
    }

    // Validate constraints
    if (hasPrefix) {
      const prefixValidation = this.validateConstraint(options.prefix!);
      if (!prefixValidation.isValid) {
        return {
          addresses: [],
          error: `Invalid prefix characters: ${prefixValidation.invalidChars.join(', ')}`,
        };
      }
    }

    if (hasSuffix) {
      const suffixValidation = this.validateConstraint(options.suffix!);
      if (!suffixValidation.isValid) {
        return {
          addresses: [],
          error: `Invalid suffix characters: ${suffixValidation.invalidChars.join(', ')}`,
        };
      }
    }

    // Generate wallets until constraints are met
    while (attempts < maxAttempts) {
      attempts++;
      
      try {
        const { prefix, suffix, prefixIsCaseSensitive, suffixIsCaseSensitive, ...baseOptions } = options;
        const wallet = await this.generateWallet(baseOptions);

        if (wallet.error) {
          return wallet;
        }

        // Check if any address matches the constraints
        const matchingAddresses = wallet.addresses.filter(addr => {
          const prefixMatch = !hasPrefix || this.matchesPrefix(
            addr.address,
            options.prefix!,
            options.prefixIsCaseSensitive
          );
          const suffixMatch = !hasSuffix || this.matchesSuffix(
            addr.address,
            options.suffix!,
            options.suffixIsCaseSensitive
          );
          
          return prefixMatch && suffixMatch;
        });

        if (matchingAddresses.length > 0) {
          const endTime = Date.now();
          const totalTime = endTime - startTime;
          
          return {
            ...wallet,
            addresses: matchingAddresses,
            stats: {
              totalTime,
              attempts,
              rate: attempts / (totalTime / 1000),
              constraintsSatisfied: true,
            },
          };
        }
      } catch (error) {
        // Continue trying on generation errors
        continue;
      }
    }

    // Max attempts reached
    const endTime = Date.now();
    const totalTime = endTime - startTime;
    
    return {
      addresses: [],
      error: `Could not generate address matching constraints after ${attempts} attempts`,
      stats: {
        totalTime,
        attempts,
        rate: attempts / (totalTime / 1000),
        constraintsSatisfied: false,
      },
    };
  }

  /**
   * Get the effective format to use for generation
   * @param requestedFormat Requested format (optional)
   * @returns Format to use
   */
  protected getEffectiveFormat(requestedFormat?: string): string | undefined {
    if (requestedFormat) {
      return this.supportsFormat(requestedFormat) ? requestedFormat : undefined;
    }
    return this.chainConfig.defaultFormat;
  }

  /**
   * Create a wallet result with chain metadata
   * @param addresses Generated addresses
   * @param mnemonic Mnemonic used for generation
   * @param format Format used
   * @param privateExtendedKey Extended private key (for HD wallets)
   * @returns Wallet result with metadata
   */
  protected createWalletResult(
    addresses: WalletAddress[],
    mnemonic?: string,
    format?: string,
    privateExtendedKey?: string
  ): WalletResult {
    const result: WalletResult = {
      addresses,
      ...(format && { format }),
      ...(mnemonic && { mnemonic }),
      ...(privateExtendedKey && { privateExtendedKey }),
    };

    // Add chain metadata
    if (this.chainConfig.tested === false) {
      result.tested = false;
    }

    if (this.chainConfig.beta === true) {
      result.beta = true;
    }

    return result;
  }

  /**
   * Get chain configuration
   * @returns Chain configuration
   */
  public getChainConfig(): ChainConfig {
    return { ...this.chainConfig };
  }

  /**
   * Get chain ID
   * @returns Chain identifier
   */
  public getChainId(): string {
    return this.chainId;
  }
}
