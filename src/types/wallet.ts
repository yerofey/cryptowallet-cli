/**
 * Wallet generation types and interfaces
 */

/**
 * Represents a single wallet address with associated keys
 */
export interface WalletAddress {
  /** Address index in multi-address generation */
  index: number;
  /** The generated wallet address */
  address: string;
  /** Private key when this row represents a key-bearing address */
  privateKey?: string;
  /** Public key for the address (optional) */
  publicKey?: string;
  /** Extended public key (for HD wallets) */
  xpubKey?: string;
  /** Display title for the address */
  title?: string;
  /** Whether to add a line break after this address in output */
  breakLine?: boolean;
  /** Whether to show this address in output */
  show?: boolean;
}

/**
 * Complete wallet generation result
 */
export interface WalletResult {
  /** Address format used for generation */
  format?: string;
  /** Generated addresses */
  addresses: WalletAddress[];
  /** Mnemonic phrase used for generation */
  mnemonic?: string;
  /** Private extended key (for HD wallets) */
  privateExtendedKey?: string;
  /** Error message if generation failed */
  error?: string;
  /** Whether the chain implementation is tested */
  tested?: boolean;
  /** Whether the chain is in beta */
  beta?: boolean;
  /** Whether a matching address was found (for vanity generation) */
  found?: boolean;
  /** Nested wallet result (for compatibility with some test expectations) */
  wallet?: WalletResult;
  /** Number of attempts made during generation */
  attempts?: number;
  /** Addresses matching prefix constraint (vanity) */
  prefixMatches?: string[];
  /** Addresses matching suffix constraint (vanity) */
  suffixMatches?: string[];
}

/**
 * Options for wallet generation
 */
export interface WalletGenerationOptions {
  /** Chain identifier */
  chainId: string;
  /** Address format (optional) */
  format?: string;
  /** Mnemonic phrase to use (optional, will generate if not provided) */
  mnemonic?: string;
  /** Number of addresses to generate */
  numberOfAddresses?: number;
  /** Desired address prefix */
  prefix?: string;
  /** Whether prefix matching is case-sensitive */
  prefixIsCaseSensitive?: boolean;
  /** Desired address suffix */
  suffix?: string;
  /** Whether suffix matching is case-sensitive */
  suffixIsCaseSensitive?: boolean;
  /** Maximum number of generation attempts */
  maxAttempts?: number;
}

/**
 * Constraint-based generation options for vanity addresses
 */
export interface ConstraintOptions extends WalletGenerationOptions {
  /** Number of worker threads to use */
  threads?: number;
  /** Callback for progress updates */
  onProgress?: (attempts: number) => void;
}

/**
 * Mnemonic generation options
 */
export interface MnemonicOptions {
  /** Mnemonic length in words (12, 15, 18, 21, 24) */
  length?: 12 | 15 | 18 | 21 | 24;
  /** Language for mnemonic generation */
  language?: string;
}

/**
 * Wallet validation result
 */
export interface WalletValidationResult {
  /** Whether the wallet data is valid */
  isValid: boolean;
  /** Error message if validation failed */
  error?: string;
  /** Validation details */
  details?: {
    /** Whether the mnemonic is valid */
    mnemonicValid?: boolean;
    /** Whether the addresses are valid */
    addressesValid?: boolean;
    /** Whether the private keys are valid */
    privateKeysValid?: boolean;
  };
}

/**
 * Vanity address search result
 */
export interface VanitySearchResult {
  /** Whether a matching address was found */
  found: boolean;
  /** Number of attempts made */
  attempts: number;
  /** Addresses that matched the prefix constraint */
  prefixMatches?: string[];
  /** Addresses that matched the suffix constraint */
  suffixMatches?: string[];
  /** Final wallet result */
  wallet?: WalletResult;
}

/**
 * Supported mnemonic lengths
 */
export type MnemonicLength = 12 | 15 | 18 | 21 | 24;

/**
 * Wallet generation statistics
 */
export interface GenerationStats {
  /** Total generation time in milliseconds */
  totalTime: number;
  /** Number of attempts made */
  attempts: number;
  /** Generation rate (attempts per second) */
  rate: number;
  /** Whether constraints were satisfied */
  constraintsSatisfied: boolean;
}
