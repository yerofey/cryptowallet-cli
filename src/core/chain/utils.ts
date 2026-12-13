/**
 * Chain configuration utilities
 * 
 * Utility functions for working with blockchain configurations
 */

import { SUPPORTED_CHAINS, type ChainConfig, type SupportedChain } from '../../types/chain.js';

/**
 * Check if a chain ID is a supported chain type
 * @param chainId - Chain identifier to check
 * @returns Type predicate indicating if chainId is a SupportedChain
 */
export function isSupportedChain(chainId: string): chainId is SupportedChain {
  return SUPPORTED_CHAINS.includes(chainId as SupportedChain);
}

/**
 * Get all supported chain identifiers as a typed array
 * @returns Array of all supported chain identifiers
 */
export function getAllSupportedChainIds(): SupportedChain[] {
  return [...SUPPORTED_CHAINS];
}

/**
 * Check if a chain supports multiple formats
 * @param config - Chain configuration
 * @returns Boolean indicating if chain has multiple formats
 */
export function hasMultipleFormats(config: ChainConfig): boolean {
  return !!(config.formats && Object.keys(config.formats).length > 1);
}

/**
 * Get the effective format name for a chain configuration
 * @param config - Chain configuration
 * @param requestedFormat - Requested format (optional)
 * @returns The format name that would be used
 */
export function getEffectiveFormat(config: ChainConfig, requestedFormat?: string): string | null {
  if (!config.formats || Object.keys(config.formats).length === 0) {
    return null;
  }

  if (requestedFormat && config.formats[requestedFormat]) {
    return requestedFormat;
  }

  return config.defaultFormat || Object.keys(config.formats)[0] || null;
}

/**
 * Check if a chain supports a specific feature flag
 * @param config - Chain configuration
 * @param flag - Feature flag to check (e.g., 'm', 'p', 's', 'f', 'g', 'n')
 * @returns Boolean indicating if the feature is supported
 */
export function supportsFeature(config: ChainConfig, flag: string): boolean {
  return config.flags.includes(flag);
}

/**
 * Get human-readable description of supported features
 * @param config - Chain configuration
 * @returns Array of feature descriptions
 */
export function getFeatureDescriptions(config: ChainConfig): string[] {
  const featureMap: Record<string, string> = {
    'm': 'Mnemonic generation',
    'n': 'Multiple wallet generation',
    'p': 'Prefix customization',
    's': 'Suffix customization',
    'f': 'Format selection',
    'g': 'Geek mode (extended info)'
  };

  return config.flags
    .filter(flag => featureMap[flag])
    .map(flag => featureMap[flag])
    .filter((description): description is string => description !== undefined);
}

/**
 * Check if a chain is in beta status
 * @param config - Chain configuration
 * @returns Boolean indicating if chain is in beta
 */
export function isBetaChain(config: ChainConfig): boolean {
  return !!config.beta;
}

/**
 * Check if a chain has been tested
 * @param config - Chain configuration
 * @returns Boolean indicating if chain has been tested
 */
export function isTestedChain(config: ChainConfig): boolean {
  return !!config.tested;
}

/**
 * Get network type for a chain
 * @param config - Chain configuration
 * @returns Network type or 'Unknown' if not specified
 */
export function getNetworkType(config: ChainConfig): string {
  return config.network || 'Unknown';
}

/**
 * Check if a chain requires activation
 * @param config - Chain configuration
 * @returns Boolean indicating if chain requires activation
 */
export function requiresActivation(config: ChainConfig): boolean {
  return !!config.requiresActivation;
}

/**
 * Get supported wallet applications for a chain
 * @param config - Chain configuration
 * @returns Array of supported wallet application names
 */
export function getSupportedWallets(config: ChainConfig): string[] {
  return config.apps || [];
}

/**
 * Normalize chain ID to uppercase
 * @param chainId - Chain identifier
 * @returns Normalized chain ID
 */
export function normalizeChainId(chainId: string): string {
  return chainId.toUpperCase();
}

/**
 * Validate prefix test regex pattern
 * @param pattern - Regex pattern to validate
 * @returns Boolean indicating if pattern is valid
 */
export function isValidPrefixPattern(pattern: string): boolean {
  try {
    new RegExp(pattern);
    return true;
  } catch {
    return false;
  }
}
