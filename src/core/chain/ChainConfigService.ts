/**
 * Chain Configuration Service
 * 
 * Handles loading, caching, and validation of blockchain configuration files.
 * Provides format resolution for chains with multiple address formats.
 */

import { readdir, readFile } from 'node:fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';
import type { 
  ChainConfig, 
  ChainFormat, 
  ChainValidationResult, 
  FormatResolutionOptions,
  ResolvedChainConfig
} from '../../types/chain.js';
import { ChainNotSupportedError } from '../../types/errors.js';

// Get the directory of the current module
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Service for managing blockchain configuration files
 */
export class ChainConfigService {
  private configCache = new Map<string, ChainConfig>();
  private supportedChainsCache: string[] | null = null;
  private readonly chainsDirectory: string;

  constructor(chainsDirectory?: string) {
    if (chainsDirectory) {
      this.chainsDirectory = chainsDirectory;
    } else {
      // Try to find chains directory relative to this module
      // In built version: dist/core/chain/ChainConfigService.js -> dist/chains
      // In source version: src/core/chain/ChainConfigService.ts -> src/chains
      const builtChainsPath = join(__dirname, '../../chains');
      const sourceChainsPath = join(process.cwd(), 'src/chains');
      
      if (existsSync(builtChainsPath)) {
        this.chainsDirectory = builtChainsPath;
      } else if (existsSync(sourceChainsPath)) {
        this.chainsDirectory = sourceChainsPath;
      } else {
        // Fallback to built path
        this.chainsDirectory = builtChainsPath;
      }
    }
  }

  /**
   * Load chain configuration from JSON file
   * @param chainId - Chain identifier (e.g., 'BTC', 'ETH')
   * @returns Promise resolving to chain configuration
   * @throws Error if chain is not supported or configuration is invalid
   */
  async loadChainConfig(chainId: string): Promise<ChainConfig> {
    const cachedConfig = this.configCache.get(chainId);
    if (cachedConfig) {
      return cachedConfig;
    }

    try {
      const configPath = join(this.chainsDirectory, `${chainId}.json`);
      const configData = await readFile(configPath, 'utf-8');
      const config = JSON.parse(configData) as ChainConfig;

      // Validate the configuration
      const validationResult = this.validateChainConfig(config);
      if (!validationResult.isValid) {
        throw new Error(`Invalid chain configuration for ${chainId}: ${validationResult.error}`);
      }

      // Cache the validated configuration
      this.configCache.set(chainId, config);
      return config;
    } catch (error) {
      if (error instanceof Error && error.message.includes('ENOENT')) {
        throw new Error(`Chain ${chainId} is not supported`);
      }
      throw error;
    }
  }

  /**
   * Get all supported chain identifiers
   * @returns Promise resolving to array of supported chain IDs
   */
  async getAllSupportedChains(): Promise<string[]> {
    if (this.supportedChainsCache) {
      return this.supportedChainsCache;
    }

    try {
      const files = await readdir(this.chainsDirectory);
      
      const chainIds = files
        .filter((file: string) => file.endsWith('.json'))
        .map((file: string) => file.replace('.json', ''))
        .sort();

      this.supportedChainsCache = chainIds;
      return chainIds;
    } catch (error) {
      throw new Error(`Failed to read chains directory: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Resolve chain format configuration
   * @param config - Base chain configuration
   * @param format - Requested format (optional)
   * @returns Resolved chain configuration with format-specific settings
   */
  resolveChainFormat(config: ChainConfig, format?: string): ResolvedChainConfig {
    // If no formats are defined, return the base config
    if (!config.formats || Object.keys(config.formats).length === 0) {
      return config;
    }

    // Determine which format to use
    const targetFormat = format?.length ? format : config.defaultFormat ?? Object.keys(config.formats)[0];

    // Check if the requested format exists
    const formatConfig = targetFormat === undefined ? undefined : config.formats[targetFormat];
    if (!formatConfig) {
      const availableFormats = Object.keys(config.formats).join(', ');
      throw new Error(`Format '${targetFormat}' not available for chain. Available formats: ${availableFormats}`);
    }

    // Create a new resolved configuration
    const resolved = { ...config } as ResolvedChainConfig;

    // Override base properties with format-specific ones
    resolved.startsWith = formatConfig.startsWith ?? config.startsWith;
    resolved.prefixTest = formatConfig.prefixTest ?? config.prefixTest;
    resolved.requiresActivation = formatConfig.requiresActivation ?? config.requiresActivation;
    if (formatConfig.network !== undefined) {
      resolved.network = formatConfig.network;
    }
    
    if (formatConfig.rareSymbols) {
      resolved.rareSymbols = formatConfig.rareSymbols;
    }
    
    if (formatConfig.apps) {
      resolved.apps = formatConfig.apps;
    }
    
    if (formatConfig.flags) {
      resolved.flags = formatConfig.flags;
    }

    // Add format-specific properties
    resolved.format = formatConfig.format;
    
    if (formatConfig.path) {
      resolved.path = formatConfig.path;
    }
    
    if (formatConfig.purpose) {
      resolved.purpose = formatConfig.purpose;
    }

    return resolved;
  }

  /**
   * Validate if a chain is supported
   * @param chainId - Chain identifier to validate
   * @returns Boolean indicating if chain is supported
   */
  async validateChainSupport(chainId: string): Promise<boolean> {
    try {
      await this.loadChainConfig(chainId);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get available formats for a chain
   * @param chainId - Chain identifier
   * @returns Promise resolving to array of available format names
   */
  async getAvailableFormats(chainId: string): Promise<string[]> {
    const config = await this.loadChainConfig(chainId);
    
    if (!config.formats) {
      return [];
    }

    return Object.keys(config.formats);
  }

  /**
   * Resolve format with options
   * @param options - Format resolution options
   * @returns Promise resolving to resolved chain configuration
   */
  async resolveFormat(options: FormatResolutionOptions): Promise<ResolvedChainConfig> {
    const config = await this.loadChainConfig(options.chainId);
    
    try {
      return this.resolveChainFormat(config, options.format);
    } catch (error) {
      if (options.useDefaultOnNotFound && options.format) {
        // Try to use default format if requested format is not found
        return this.resolveChainFormat(config);
      }
      throw error;
    }
  }

  /**
   * Resolve chain ID with case-insensitive lookup and alias support
   * @param chainInput - Chain identifier input (can be lowercase, mixed case, or alias)
   * @returns Promise resolving to the canonical chain ID
   * @throws ChainNotSupportedError if chain is not found with suggestions
   */
  async resolveChainId(chainInput: string): Promise<string> {
    const normalizedInput = chainInput.trim().toUpperCase();
    
    // Check if exact match exists
    if (await this.chainExists(normalizedInput)) {
      return normalizedInput;
    }

    // Check for common aliases or variations
    const aliases = this.getChainAliases();
    const resolvedChain = aliases[normalizedInput];
    
    if (resolvedChain && await this.chainExists(resolvedChain)) {
      return resolvedChain;
    }

    // If no match found, throw error with suggestions
    const availableChains = await this.getAllSupportedChains();
    const suggestions = this.findSimilarChains(normalizedInput, availableChains);
    
    const suggestionText = suggestions.length > 0 
      ? ` Did you mean: ${suggestions.join(', ')}?`
      : '';
    
    throw new ChainNotSupportedError(
      `Chain "${chainInput}" is not supported.${suggestionText} Use --list to see all supported chains.`
    );
  }

  /**
   * Check if a chain exists (case-sensitive)
   * @param chainId - Chain identifier to check
   * @returns Promise resolving to boolean indicating if chain exists
   */
  private async chainExists(chainId: string): Promise<boolean> {
    try {
      await this.loadChainConfig(chainId);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get chain aliases mapping for common variations
   * @returns Record mapping aliases to canonical chain IDs
   */
  getChainAliases(): Record<string, string> {
    return {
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
    };
  }

  /**
   * Find similar chain names using fuzzy matching
   * @param input - Input chain name
   * @param availableChains - List of available chain IDs
   * @returns Array of similar chain names
   */
  private findSimilarChains(input: string, availableChains: string[]): string[] {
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
      const distance = this.levenshteinDistance(inputLower, chainLower);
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
  }

  /**
   * Calculate Levenshtein distance between two strings
   * @param str1 - First string
   * @param str2 - Second string
   * @returns Levenshtein distance
   */
  private levenshteinDistance(str1: string, str2: string): number {
    let previous = Array.from({ length: str1.length + 1 }, (_, index) => index);
    for (let column = 0; column < str2.length; column++) {
      const current = [column + 1];
      for (let index = 0; index < str1.length; index++) {
        const cost = str1[index] === str2[column] ? 0 : 1;
        current.push(Math.min(
          (current[index] ?? 0) + 1,
          (previous[index + 1] ?? 0) + 1,
          (previous[index] ?? 0) + cost,
        ));
      }
      previous = current;
    }
    return previous[str1.length] ?? 0;
  }

  /**
   * Clear configuration cache
   */
  clearCache(): void {
    this.configCache.clear();
    this.supportedChainsCache = null;
  }

  /**
   * Validate chain configuration structure
   * @param config - Configuration to validate
   * @param chainId - Chain identifier for error messages
   * @returns Validation result
   */
  private validateChainConfig(config: ChainConfig): ChainValidationResult {
    // Required fields validation
    if (!config.title) {
      return { isValid: false, error: 'Missing required field: title' };
    }

    // startsWith and prefixTest are required unless the chain has formats
    if (!config.formats || Object.keys(config.formats).length === 0) {
      if (!config.startsWith && config.startsWith !== '') {
        return { isValid: false, error: 'Missing required field: startsWith' };
      }

      if (!config.prefixTest) {
        return { isValid: false, error: 'Missing required field: prefixTest' };
      }
    }

    // flags are required unless the chain has formats (where flags are per-format)
    if (!config.formats || Object.keys(config.formats).length === 0) {
      if (!Array.isArray(config.flags)) {
        return { isValid: false, error: 'flags must be an array' };
      }
    }

    // Validate formats if present
    if (config.formats) {
      for (const [formatName, formatConfig] of Object.entries(config.formats)) {
        const formatValidation = this.validateFormatConfig(formatConfig);
        if (!formatValidation.isValid) {
          return { 
            isValid: false, 
            error: `Invalid format '${formatName}': ${formatValidation.error}` 
          };
        }
      }

      // Validate default format exists if specified
      if (config.defaultFormat && !config.formats[config.defaultFormat]) {
        return { 
          isValid: false, 
          error: `Default format '${config.defaultFormat}' not found in available formats` 
        };
      }
    }

    return { isValid: true, config };
  }

  /**
   * Validate format configuration structure
   * @param formatConfig - Format configuration to validate
   * @param formatName - Format name for error messages
   * @returns Validation result
   */
  private validateFormatConfig(formatConfig: ChainFormat): ChainValidationResult {
    if (!formatConfig.format) {
      return { isValid: false, error: 'Missing required field: format' };
    }

    if (!formatConfig.startsWith && formatConfig.startsWith !== '') {
      return { isValid: false, error: 'Missing required field: startsWith' };
    }

    if (formatConfig.flags && !Array.isArray(formatConfig.flags)) {
      return { isValid: false, error: 'flags must be an array' };
    }

    if (formatConfig.apps && !Array.isArray(formatConfig.apps)) {
      return { isValid: false, error: 'apps must be an array' };
    }

    return { isValid: true };
  }
}
