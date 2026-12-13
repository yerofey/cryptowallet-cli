/**
 * Chain configuration types for blockchain wallet generation
 */

/**
 * Represents a specific format configuration for a blockchain
 */
export interface ChainFormat {
  /** Format identifier (e.g., 'bech32', 'legacy', 'segwit') */
  format: string;
  /** Network override for this format */
  network?: string;
  /** Address prefix pattern (e.g., 'bc1q', '1', '3') */
  startsWith: string;
  /** Regex pattern for valid prefix characters */
  prefixTest?: string;
  /** Regex pattern for rare symbols in addresses */
  rareSymbols?: string;
  /** BIP derivation path (e.g., "m/84'/0") */
  path?: string;
  /** BIP purpose number (e.g., 44, 49, 84, 86) */
  purpose?: number;
  /** Supported wallet applications */
  apps?: string[];
  /** Supported feature flags */
  flags?: string[];
  /** Whether this format requires account activation */
  requiresActivation?: boolean;
}

/**
 * Main chain configuration interface
 */
export interface ChainConfig {
  /** Human-readable chain name */
  title: string;
  /** Network type (e.g., 'EVM', 'Bitcoin-like', 'SVM') */
  network?: string;
  /** Default address prefix pattern */
  startsWith: string;
  /** Regex pattern for valid prefix characters */
  prefixTest: string;
  /** Regex pattern for rare symbols in addresses */
  rareSymbols?: string;
  /** Supported wallet applications */
  apps?: string[];
  /** Supported feature flags (m=mnemonic, n=number, p=prefix, s=suffix, f=format, g=geek) */
  flags: string[];
  /** Default format when multiple formats are available */
  defaultFormat?: string;
  /** Available address formats for this chain */
  formats?: Record<string, ChainFormat>;
  /** Whether the chain requires activation */
  requiresActivation?: boolean;
  /** Whether the chain is in beta */
  beta?: boolean;
  /** Whether the chain has been tested */
  tested?: boolean;
  /** Legacy script type for coinkey-based chains */
  script?: string;
}

/**
 * Supported blockchain identifiers
 */
export const SUPPORTED_CHAINS = [
  'ADA', 'BCH', 'BLK', 'BNB', 'BTC', 'BTG', 'DASH', 'DCR', 'DGB', 'DOGE',
  'ETC', 'ETH', 'EVM', 'LTC', 'MONA', 'NBT', 'NMC', 'ONE', 'PLS', 'PPC',
  'QTUM', 'RDD', 'SOL', 'SUI', 'TON', 'TRON', 'TRX', 'VIA', 'VTC', 'XLM',
  'XRP', 'XTZ', 'ZEC',
] as const;

export type SupportedChain = (typeof SUPPORTED_CHAINS)[number];

/**
 * Chain validation result
 */
export interface ChainValidationResult {
  /** Whether the chain is valid */
  isValid: boolean;
  /** Error message if validation failed */
  error?: string;
  /** Resolved chain configuration */
  config?: ChainConfig;
}

/**
 * Chain format resolution options
 */
export interface FormatResolutionOptions {
  /** Chain identifier */
  chainId: string;
  /** Requested format (optional) */
  format?: string;
  /** Whether to use default format if requested format is not found */
  useDefaultOnNotFound?: boolean;
}

/**
 * Resolved chain configuration with format-specific properties
 */
export interface ResolvedChainConfig extends ChainConfig {
  /** Active format identifier */
  format?: string;
  /** BIP derivation path */
  path?: string;
  /** BIP purpose number */
  purpose?: number;
}
