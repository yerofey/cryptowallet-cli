/**
 * Input validation utilities
 */

import { WalletGenerationOptions, MnemonicLength } from '../types/wallet.js';
import { ChainConfig } from '../types/chain.js';
import { validateMnemonic, SUPPORTED_MNEMONIC_LENGTHS } from './crypto.js';

/**
 * Validation result interface
 */
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validate wallet generation options
 * @param options Options to validate
 * @param chainConfig Chain configuration for validation context
 * @returns Validation result
 */
/**
 * Get flags for a chain configuration, handling both top-level and format-specific flags
 * @param chainConfig Chain configuration
 * @param format Optional format to get flags from
 * @returns Array of supported flags
 */
function getChainFlags(chainConfig: ChainConfig, format?: string): string[] {
  // If chain has top-level flags, use those
  if (chainConfig.flags && Array.isArray(chainConfig.flags)) {
    return chainConfig.flags;
  }

  // If format is specified and chain has formats, get flags from that format
  const formatFlags = format && chainConfig.formats?.[format]?.flags;
  if (formatFlags) {
    return formatFlags;
  }

  // If chain has formats, get flags from default format or first available format
  if (chainConfig.formats) {
    const formatKey = chainConfig.defaultFormat ?? Object.keys(chainConfig.formats)[0];
    const defaultFlags = formatKey && chainConfig.formats[formatKey]?.flags;
    if (defaultFlags) {
      return defaultFlags;
    }
  }

  // Default to empty array if no flags found
  return [];
}

export function validateWalletGenerationOptions(
  options: WalletGenerationOptions,
  chainConfig: ChainConfig
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const flags = getChainFlags(chainConfig, options.format);

  // Validate chain ID
  if (!options.chainId || typeof options.chainId !== 'string') {
    errors.push('Chain ID is required and must be a string');
  }

  // Validate format
  if (options.format) {
    if (typeof options.format !== 'string') {
      errors.push('Format must be a string');
    } else if (chainConfig.formats && !Object.keys(chainConfig.formats).includes(options.format)) {
      errors.push(`Unsupported format: ${options.format}. Available formats: ${Object.keys(chainConfig.formats).join(', ')}`);
    }
  }

  // Validate mnemonic
  if (options.mnemonic) {
    if (typeof options.mnemonic !== 'string') {
      errors.push('Mnemonic must be a string');
    } else if (options.chainId !== 'TON' && !validateMnemonic(options.mnemonic.trim())) {
      errors.push('Invalid mnemonic phrase');
    } else {
      const wordCount = options.mnemonic.trim().split(/\s+/).length;
      if (!SUPPORTED_MNEMONIC_LENGTHS.includes(wordCount as MnemonicLength)) {
        warnings.push(`Unusual mnemonic length: ${wordCount} words. Standard lengths are: ${SUPPORTED_MNEMONIC_LENGTHS.join(', ')}`);
      }
    }
  }

  // Validate number of addresses
  if (options.numberOfAddresses !== undefined) {
    if (!Number.isInteger(options.numberOfAddresses) || options.numberOfAddresses < 1) {
      errors.push('Number of addresses must be a positive integer');
    } else if (options.numberOfAddresses > 1000) {
      warnings.push('Generating more than 1000 addresses may impact performance');
    }

    // Check if multiple addresses are supported
    if (options.numberOfAddresses > 1 && !flags.includes('n')) {
      errors.push('Multiple address generation is not supported for this chain');
    }
  }

  // Validate prefix constraints
  if (options.prefix) {
    if (typeof options.prefix !== 'string') {
      errors.push('Prefix must be a string');
    } else {
      if (!flags.includes('p')) {
        errors.push('Prefix generation is not supported for this chain');
      } else {
        const prefixValidation = validateConstraintCharacters(options.prefix, chainConfig);
        if (!prefixValidation.isValid) {
          errors.push(`Invalid prefix characters: ${prefixValidation.invalidChars.join(', ')}`);
        }
        if (options.prefix.length > 10) {
          warnings.push('Long prefixes may take significantly longer to generate');
        }
      }
    }
  }

  // Validate suffix constraints
  if (options.suffix) {
    if (typeof options.suffix !== 'string') {
      errors.push('Suffix must be a string');
    } else {
      if (!flags.includes('s')) {
        errors.push('Suffix generation is not supported for this chain');
      } else {
        const suffixValidation = validateConstraintCharacters(options.suffix, chainConfig);
        if (!suffixValidation.isValid) {
          errors.push(`Invalid suffix characters: ${suffixValidation.invalidChars.join(', ')}`);
        }
        if (options.suffix.length > 10) {
          warnings.push('Long suffixes may take significantly longer to generate');
        }
      }
    }
  }

  // Validate case sensitivity options
  if (options.prefixIsCaseSensitive !== undefined && typeof options.prefixIsCaseSensitive !== 'boolean') {
    errors.push('Prefix case sensitivity must be a boolean');
  }

  if (options.suffixIsCaseSensitive !== undefined && typeof options.suffixIsCaseSensitive !== 'boolean') {
    errors.push('Suffix case sensitivity must be a boolean');
  }

  // Warn about performance implications
  if (options.prefix && options.suffix) {
    warnings.push('Using both prefix and suffix constraints will significantly increase generation time');
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validate constraint characters against chain rules
 * @param constraint Prefix or suffix to validate
 * @param chainConfig Chain configuration
 * @returns Validation result with invalid characters
 */
export function validateConstraintCharacters(
  constraint: string,
  chainConfig: ChainConfig
): { isValid: boolean; invalidChars: string[] } {
  if (!constraint) {
    return { isValid: true, invalidChars: [] };
  }

  const constraintChars = constraint.split('');
  const uniqueChars = [...new Set(constraintChars)];
  
  try {
    const invalidChars = uniqueChars.filter(char => {
      const prefixTestRegex = new RegExp(chainConfig.prefixTest);
      return !prefixTestRegex.test(char);
    });
    
    return {
      isValid: invalidChars.length === 0,
      invalidChars,
    };
  } catch {
    // If regex is invalid, assume all characters are invalid
    return {
      isValid: false,
      invalidChars: uniqueChars,
    };
  }
}

/**
 * Validate chain configuration
 * @param config Chain configuration to validate
 * @returns Validation result
 */
export function validateChainConfig(config: ChainConfig): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Required fields
  if (!config.title || typeof config.title !== 'string') {
    errors.push('Chain title is required and must be a string');
  }

  if (!config.startsWith || typeof config.startsWith !== 'string') {
    errors.push('startsWith is required and must be a string');
  }

  if (!config.prefixTest || typeof config.prefixTest !== 'string') {
    errors.push('prefixTest is required and must be a string');
  } else {
    // Validate regex
    try {
      new RegExp(config.prefixTest);
    } catch {
      errors.push('prefixTest must be a valid regular expression');
    }
  }

  if (!Array.isArray(config.flags)) {
    errors.push('flags must be an array');
  } else {
    const validFlags = ['m', 'n', 'p', 's', 'f', 'g'];
    const invalidFlags = config.flags.filter(flag => !validFlags.includes(flag));
    if (invalidFlags.length > 0) {
      warnings.push(`Unknown flags: ${invalidFlags.join(', ')}`);
    }
  }

  // Optional fields validation
  if (config.network && typeof config.network !== 'string') {
    errors.push('network must be a string');
  }

  if (config.rareSymbols && typeof config.rareSymbols !== 'string') {
    errors.push('rareSymbols must be a string');
  }

  if (config.apps && !Array.isArray(config.apps)) {
    errors.push('apps must be an array');
  }

  if (config.defaultFormat && typeof config.defaultFormat !== 'string') {
    errors.push('defaultFormat must be a string');
  }

  if (config.formats) {
    if (typeof config.formats !== 'object' || config.formats === null) {
      errors.push('formats must be an object');
    } else {
      // Validate each format
      Object.entries(config.formats).forEach(([formatName, formatConfig]) => {
        if (!formatConfig.format || typeof formatConfig.format !== 'string') {
          errors.push(`Format ${formatName}: format field is required and must be a string`);
        }
        if (!formatConfig.startsWith || typeof formatConfig.startsWith !== 'string') {
          errors.push(`Format ${formatName}: startsWith field is required and must be a string`);
        }
        if (formatConfig.path && typeof formatConfig.path !== 'string') {
          errors.push(`Format ${formatName}: path must be a string`);
        }
        if (formatConfig.purpose && !Number.isInteger(formatConfig.purpose)) {
          errors.push(`Format ${formatName}: purpose must be an integer`);
        }
      });
    }
  }

  if (config.requiresActivation !== undefined && typeof config.requiresActivation !== 'boolean') {
    errors.push('requiresActivation must be a boolean');
  }

  if (config.beta !== undefined && typeof config.beta !== 'boolean') {
    errors.push('beta must be a boolean');
  }

  if (config.tested !== undefined && typeof config.tested !== 'boolean') {
    errors.push('tested must be a boolean');
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validate mnemonic length
 * @param length Mnemonic length to validate
 * @returns Whether the length is supported
 */
export function isValidMnemonicLength(length: number): length is MnemonicLength {
  return SUPPORTED_MNEMONIC_LENGTHS.includes(length as MnemonicLength);
}

/**
 * Validate address format
 * @param address Address to validate
 * @param chainConfig Chain configuration for validation context
 * @returns Whether the address format is valid
 */
export function validateAddressFormat(address: string, chainConfig: ChainConfig): boolean {
  if (!address || typeof address !== 'string') {
    return false;
  }

  try {
    const startsWithSymbols = chainConfig.startsWith.split('|');
    return startsWithSymbols.some(symbol => address.startsWith(symbol));
  } catch {
    return false;
  }
}

/**
 * Sanitize user input string
 * @param input Input string to sanitize
 * @param maxLength Maximum allowed length
 * @returns Sanitized string
 */
export function sanitizeInput(input: string, maxLength: number = 1000): string {
  if (!input || typeof input !== 'string') {
    return '';
  }

  return input.trim().slice(0, maxLength);
}

/**
 * Validate numeric input
 * @param value Value to validate
 * @param min Minimum allowed value
 * @param max Maximum allowed value
 * @returns Validation result
 */
export function validateNumericInput(
  value: unknown,
  min: number = 1,
  max: number = Number.MAX_SAFE_INTEGER
): { isValid: boolean; error?: string } {
  if (value === undefined || value === null) {
    return { isValid: false, error: 'Value is required' };
  }

  const num = Number(value);
  if (!Number.isInteger(num)) {
    return { isValid: false, error: 'Value must be an integer' };
  }

  if (num < min) {
    return { isValid: false, error: `Value must be at least ${min}` };
  }

  if (num > max) {
    return { isValid: false, error: `Value must be at most ${max}` };
  }

  return { isValid: true };
}
