/**
 * Base interfaces for wallet generators
 */

import { ChainConfig } from './chain.js';

// Re-export the actual BaseWalletGenerator from the core module
export { BaseWalletGenerator } from '../core/wallet/BaseWalletGenerator.js';

/**
 * Generator factory interface
 */
export interface WalletGeneratorFactory {
  /**
   * Create a wallet generator for the specified chain
   * @param chainId Chain identifier
   * @param chainConfig Chain configuration
   * @returns Wallet generator instance
   */
  createGenerator(chainId: string, chainConfig: ChainConfig): import('../core/wallet/BaseWalletGenerator.js').BaseWalletGenerator;

  /**
   * Get all supported chain IDs
   * @returns Array of supported chain identifiers
   */
  getSupportedChains(): string[];

  /**
   * Check if a chain is supported
   * @param chainId Chain identifier to check
   * @returns Whether the chain is supported
   */
  isChainSupported(chainId: string): boolean;
}

/**
 * Generator registry interface
 */
export interface GeneratorRegistry {
  /**
   * Register a generator class for a chain
   * @param chainId Chain identifier
   * @param generatorClass Generator class constructor
   */
  register(chainId: string, generatorClass: new (config: ChainConfig) => import('../core/wallet/BaseWalletGenerator.js').BaseWalletGenerator): void;

  /**
   * Get generator class for a chain
   * @param chainId Chain identifier
   * @returns Generator class constructor or undefined
   */
  get(chainId: string): (new (config: ChainConfig) => import('../core/wallet/BaseWalletGenerator.js').BaseWalletGenerator) | undefined;

  /**
   * Check if a generator is registered for a chain
   * @param chainId Chain identifier
   * @returns Whether a generator is registered
   */
  has(chainId: string): boolean;

  /**
   * Get all registered chain IDs
   * @returns Array of registered chain identifiers
   */
  getRegisteredChains(): string[];
}

/**
 * Generator capabilities interface
 */
export interface GeneratorCapabilities {
  /** Supports mnemonic-based generation */
  supportsMnemonic: boolean;
  /** Supports multiple address generation */
  supportsMultipleAddresses: boolean;
  /** Supports prefix constraints */
  supportsPrefix: boolean;
  /** Supports suffix constraints */
  supportsSuffix: boolean;
  /** Supports format selection */
  supportsFormats: boolean;
  /** Available formats */
  availableFormats: string[];
  /** Maximum addresses per generation */
  maxAddresses?: number;
  /** Supported mnemonic lengths */
  supportedMnemonicLengths: number[];
}