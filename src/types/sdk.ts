/**
 * SDK-specific types and interfaces
 */

import { WalletResult } from './wallet.js';
import { ChainConfig } from './chain.js';

/**
 * SDK wallet generation options (simplified for programmatic use)
 */
export interface SDKWalletOptions {
  /** Target blockchain chain */
  chain: string;
  /** Address format (optional) */
  format?: string;
  /** Mnemonic phrase (optional) */
  mnemonic?: string;
  /** Number of addresses to generate (default: 1) */
  count?: number;
  /** Desired address prefix (optional) */
  prefix?: string;
  /** Desired address suffix (optional) */
  suffix?: string;
  /** Whether prefix/suffix matching is case-sensitive */
  caseSensitive?: boolean;
}

/**
 * SDK chain information response
 */
export interface SDKChainInfo extends ChainConfig {
  /** Chain identifier */
  id: string;
  /** Available formats for this chain */
  availableFormats: string[];
  /** Supported features */
  supportedFeatures: SDKFeature[];
}

/**
 * SDK supported features
 */
export type SDKFeature = 
  | 'mnemonic'
  | 'multiple-addresses'
  | 'prefix-search'
  | 'suffix-search'
  | 'format-selection'
  | 'geek-mode';

/**
 * SDK mnemonic generation options
 */
export interface SDKMnemonicOptions {
  /** Mnemonic length in words */
  length?: 12 | 15 | 18 | 21 | 24;
  /** Language for mnemonic generation */
  language?: string;
  /** Chain to generate mnemonic for (optional, affects mnemonic type) */
  chain?: string;
}

/**
 * SDK validation options
 */
export interface SDKValidationOptions {
  /** Chain to validate against (optional) */
  chain?: string;
  /** Whether to perform strict validation */
  strict?: boolean;
}

/**
 * SDK configuration options
 */
export interface SDKConfig {
  /** Custom chain configurations directory */
  chainsDir?: string;
  /** Default number of generation threads */
  defaultThreads?: number;
  /** Enable debug logging */
  debug?: boolean;
  /** Custom crypto libraries */
  cryptoLibraries?: Record<string, unknown>;
}

/**
 * SDK initialization result
 */
export interface SDKInitResult {
  /** Whether initialization was successful */
  success: boolean;
  /** Error message if initialization failed */
  error?: string;
  /** Number of loaded chains */
  chainsLoaded?: number;
  /** SDK version */
  version?: string;
}

/**
 * SDK method response wrapper
 */
export interface SDKResponse<T> {
  /** Whether the operation was successful */
  success: boolean;
  /** Response data */
  data?: T;
  /** Error message if operation failed */
  error?: string;
  /** Additional metadata */
  metadata?: {
    /** Operation duration in milliseconds */
    duration?: number;
    /** SDK version */
    version?: string;
    /** Timestamp */
    timestamp?: number;
  };
}

/**
 * SDK wallet generation response
 */
export type SDKWalletResponse = SDKResponse<WalletResult>;

/**
 * SDK chain list response
 */
export type SDKChainListResponse = SDKResponse<SDKChainInfo[]>;

/**
 * SDK chain info response
 */
export type SDKChainInfoResponse = SDKResponse<SDKChainInfo>;

/**
 * SDK mnemonic validation response
 */
export interface SDKMnemonicValidationResponse extends SDKResponse<boolean> {
  /** Validation details */
  details?: {
    /** Mnemonic word count */
    wordCount: number;
    /** Whether word count is valid */
    validWordCount: boolean;
    /** Whether all words are in dictionary */
    validWords: boolean;
    /** Whether checksum is valid */
    validChecksum: boolean;
  };
}

/**
 * SDK event types for async operations
 */
export type SDKEventType = 
  | 'generation-start'
  | 'generation-progress'
  | 'generation-complete'
  | 'generation-error'
  | 'validation-complete'
  | 'chain-loaded';

/**
 * SDK event data
 */
export interface SDKEventData {
  /** Event type */
  type: SDKEventType;
  /** Event payload */
  payload: unknown;
  /** Timestamp */
  timestamp: number;
}

/**
 * SDK event listener
 */
export interface SDKEventListener {
  (event: SDKEventData): void;
}