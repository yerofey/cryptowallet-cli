/**
 * Type validation utilities and schemas
 */

import type {
  ChainConfig, 
  ChainFormat, 
  SupportedChain,
  WalletGenerationOptions,
  WalletResult,
  WalletAddress,
  CliOptions,
  MnemonicLength
} from './index.js';
import { SUPPORTED_CHAINS } from './chain.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validation result interface
 */
export interface TypeValidationResult {
  /** Whether the validation passed */
  isValid: boolean;
  /** Validation errors */
  errors: string[];
  /** Validation warnings */
  warnings: string[];
}

/**
 * Chain configuration validator
 */
export class ChainConfigValidator {
  /**
   * Validate a chain configuration object
   */
  static validate(config: unknown): TypeValidationResult {
    if (!isRecord(config)) {
      return { isValid: false, errors: ['Expected an object'], warnings: [] };
    }
    const { title, startsWith, prefixTest, flags, network, apps, formats, beta, tested } = config;
    const errors: string[] = [];
    const warnings: string[] = [];

    // Required fields
    if (!title || typeof title !== 'string') {
      errors.push('title is required and must be a string');
    }

    if (typeof startsWith !== 'string') {
      errors.push('startsWith is required and must be a string');
    }

    if (!prefixTest || typeof prefixTest !== 'string') {
      errors.push('prefixTest is required and must be a string');
    }

    if (!Array.isArray(flags)) {
      errors.push('flags is required and must be an array');
    } else {
      const validFlags = ['m', 'n', 'p', 's', 'f', 'g'];
      const invalidFlags = flags.filter((flag: unknown) => typeof flag !== 'string' || !validFlags.includes(flag));
      if (invalidFlags.length > 0) {
        errors.push(`Invalid flags: ${invalidFlags.join(', ')}`);
      }
    }

    // Optional fields validation
    if (network && typeof network !== 'string') {
      errors.push('network must be a string if provided');
    }

    if (apps && !Array.isArray(apps)) {
      errors.push('apps must be an array if provided');
    }

    if (formats) {
      if (typeof formats !== 'object') {
        errors.push('formats must be an object if provided');
      } else {
        Object.entries(formats).forEach(([key, format]) => {
          const formatResult = ChainFormatValidator.validate(format);
          if (!formatResult.isValid) {
            errors.push(`Format ${key}: ${formatResult.errors.join(', ')}`);
          }
        });
      }
    }

    // Warnings
    if (beta === true) {
      warnings.push('Chain is marked as beta');
    }

    if (tested === false) {
      warnings.push('Chain is marked as not tested');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }
}

/**
 * Chain format validator
 */
export class ChainFormatValidator {
  /**
   * Validate a chain format object
   */
  static validate(format: unknown): TypeValidationResult {
    if (!isRecord(format)) {
      return { isValid: false, errors: ['Expected an object'], warnings: [] };
    }
    const { format: name, startsWith, purpose, apps, flags } = format;
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!name || typeof name !== 'string') {
      errors.push('format is required and must be a string');
    }

    if (typeof startsWith !== 'string') {
      errors.push('startsWith is required and must be a string');
    }

    if (purpose && typeof purpose !== 'number') {
      errors.push('purpose must be a number if provided');
    }

    if (apps && !Array.isArray(apps)) {
      errors.push('apps must be an array if provided');
    }

    if (flags && !Array.isArray(flags)) {
      errors.push('flags must be an array if provided');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }
}

/**
 * Wallet generation options validator
 */
export class WalletOptionsValidator {
  /**
   * Validate wallet generation options
   */
  static validate(options: unknown): TypeValidationResult {
    if (!isRecord(options)) {
      return { isValid: false, errors: ['Expected an object'], warnings: [] };
    }
    const { chainId, numberOfAddresses, mnemonic, prefix, suffix, prefixIsCaseSensitive, suffixIsCaseSensitive } = options;
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!chainId || typeof chainId !== 'string') {
      errors.push('chainId is required and must be a string');
    }

    if (numberOfAddresses && typeof numberOfAddresses !== 'number') {
      errors.push('numberOfAddresses must be a number if provided');
    }

    if (typeof numberOfAddresses === 'number' && numberOfAddresses < 1) {
      errors.push('numberOfAddresses must be at least 1');
    }

    if (mnemonic && typeof mnemonic !== 'string') {
      errors.push('mnemonic must be a string if provided');
    }

    if (prefix && typeof prefix !== 'string') {
      errors.push('prefix must be a string if provided');
    }

    if (suffix && typeof suffix !== 'string') {
      errors.push('suffix must be a string if provided');
    }

    if (prefixIsCaseSensitive && typeof prefixIsCaseSensitive !== 'boolean') {
      errors.push('prefixIsCaseSensitive must be a boolean if provided');
    }

    if (suffixIsCaseSensitive && typeof suffixIsCaseSensitive !== 'boolean') {
      errors.push('suffixIsCaseSensitive must be a boolean if provided');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }
}

/**
 * CLI options validator
 */
export class CliOptionsValidator {
  /**
   * Validate CLI options
   */
  static validate(options: unknown): TypeValidationResult {
    if (!isRecord(options)) {
      return { isValid: false, errors: ['Expected an object'], warnings: [] };
    }
    const { chain, number, threads, csv, prefix, prefixSensitive, suffix, suffixSensitive } = options;
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!chain || typeof chain !== 'string') {
      errors.push('chain is required and must be a string');
    }

    if (number && typeof number !== 'number') {
      errors.push('number must be a number if provided');
    }

    if (threads && typeof threads !== 'number') {
      errors.push('threads must be a number if provided');
    }

    if (csv && typeof csv !== 'string' && typeof csv !== 'boolean') {
      errors.push('csv must be a string or boolean if provided');
    }

    // Validate mutually exclusive options
    if (prefix && prefixSensitive) {
      warnings.push('Both prefix and prefixSensitive provided, prefixSensitive will take precedence');
    }

    if (suffix && suffixSensitive) {
      warnings.push('Both suffix and suffixSensitive provided, suffixSensitive will take precedence');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }
}

/**
 * Type guard functions
 */
export class TypeGuards {
  /**
   * Check if value is a valid ChainConfig
   */
  static isChainConfig(value: unknown): value is ChainConfig {
    return ChainConfigValidator.validate(value).isValid;
  }

  /**
   * Check if value is a valid ChainFormat
   */
  static isChainFormat(value: unknown): value is ChainFormat {
    return ChainFormatValidator.validate(value).isValid;
  }

  /**
   * Check if value is a valid WalletGenerationOptions
   */
  static isWalletGenerationOptions(value: unknown): value is WalletGenerationOptions {
    return WalletOptionsValidator.validate(value).isValid;
  }

  /**
   * Check if value is a valid CliOptions
   */
  static isCliOptions(value: unknown): value is CliOptions {
    return CliOptionsValidator.validate(value).isValid;
  }

  /**
   * Check if value is a valid SupportedChain
   */
  static isSupportedChain(value: unknown): value is SupportedChain {
    return typeof value === 'string' && SUPPORTED_CHAINS.includes(value as SupportedChain);
  }

  /**
   * Check if value is a valid MnemonicLength
   */
  static isMnemonicLength(value: unknown): value is MnemonicLength {
    const validLengths: MnemonicLength[] = [12, 15, 18, 21, 24];
    return typeof value === 'number' && validLengths.includes(value as MnemonicLength);
  }

  /**
   * Check if value is a valid WalletAddress
   */
  static isWalletAddress(value: unknown): value is WalletAddress {
    return (
      isRecord(value) &&
      typeof value['index'] === 'number' &&
      typeof value['address'] === 'string' &&
      (value['privateKey'] === undefined || typeof value['privateKey'] === 'string')
    );
  }

  /**
   * Check if value is a valid WalletResult
   */
  static isWalletResult(value: unknown): value is WalletResult {
    return (
      isRecord(value) &&
      Array.isArray(value['addresses']) &&
      value['addresses'].every(TypeGuards.isWalletAddress)
    );
  }
}

/**
 * Schema definitions for runtime validation
 */
export const Schemas = {
  ChainConfig: {
    type: 'object',
    required: ['title', 'startsWith', 'prefixTest', 'flags'],
    properties: {
      title: { type: 'string' },
      network: { type: 'string' },
      startsWith: { type: 'string' },
      prefixTest: { type: 'string' },
      rareSymbols: { type: 'string' },
      apps: { type: 'array', items: { type: 'string' } },
      flags: { type: 'array', items: { type: 'string' } },
      defaultFormat: { type: 'string' },
      formats: { type: 'object' },
      requiresActivation: { type: 'boolean' },
      beta: { type: 'boolean' },
      tested: { type: 'boolean' },
      script: { type: 'string' },
    },
  },

  WalletGenerationOptions: {
    type: 'object',
    required: ['chainId'],
    properties: {
      chainId: { type: 'string' },
      format: { type: 'string' },
      mnemonic: { type: 'string' },
      numberOfAddresses: { type: 'number', minimum: 1 },
      prefix: { type: 'string' },
      prefixIsCaseSensitive: { type: 'boolean' },
      suffix: { type: 'string' },
      suffixIsCaseSensitive: { type: 'boolean' },
    },
  },

  CliOptions: {
    type: 'object',
    required: ['chain'],
    properties: {
      chain: { type: 'string' },
      copy: { type: 'boolean' },
      csv: { oneOf: [{ type: 'string' }, { type: 'boolean' }] },
      format: { type: 'string' },
      filename: { type: 'string' },
      geek: { type: 'boolean' },
      list: { type: 'boolean' },
      mnemonic: { oneOf: [{ type: 'string' }, { type: 'boolean' }] },
      number: { type: 'number', minimum: 1 },
      output: { type: 'string' },
      prefix: { type: 'string' },
      prefixSensitive: { type: 'string' },
      qr: { type: 'boolean' },
      suffix: { type: 'string' },
      suffixSensitive: { type: 'string' },
      threads: { type: 'number', minimum: 1 },
      version: { type: 'boolean' },
      donate: { type: 'boolean' },
    },
  },
} as const;
