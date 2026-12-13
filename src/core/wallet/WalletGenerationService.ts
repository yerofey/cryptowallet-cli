/**
 * Main orchestration service for wallet generation
 */

import { WalletResult, WalletGenerationOptions, ConstraintOptions, VanitySearchResult } from '../../types/wallet.js';
import { ChainConfig } from '../../types/chain.js';
import { GeneratorCapabilities } from '../../types/generators.js';
import { WorkerManagerConfig, WorkerPoolStats } from '../../types/workers.js';

import { ChainConfigService } from '../chain/ChainConfigService.js';
import { WalletGeneratorFactory } from './WalletGeneratorFactory.js';
import { WalletWorkerManager } from '../../workers/WalletWorkerManager.js';
import { validateWalletGenerationOptions } from '../../utils/validation.js';

/**
 * Service for orchestrating wallet generation across different blockchains
 */
export class WalletGenerationService {
  private workerManager?: WalletWorkerManager;
  private workerInitialization?: Promise<void>;

  constructor(
    private chainConfigService: ChainConfigService,
    private generatorFactory: WalletGeneratorFactory,
    workerConfig?: WorkerManagerConfig
  ) {
    // Initialize worker manager if multi-threading is enabled
    if (workerConfig && workerConfig.numWorkers > 1) {
      this.workerManager = new WalletWorkerManager(workerConfig);
    }
  }

  /**
   * Generate a wallet for the specified chain
   * @param options Wallet generation options
   * @returns Promise resolving to wallet result
   */
  async generateWallet(options: WalletGenerationOptions): Promise<WalletResult> {
    try {
      // Load chain configuration first
      const chainConfig = await this.chainConfigService.loadChainConfig(options.chainId);
      const resolvedConfig = this.resolveConfigForGeneration(chainConfig, options.format);

      // Validate generator capabilities with actual chain config
      const capabilityValidation = this.generatorFactory.validateGeneratorCapabilitiesWithConfig(options.chainId, chainConfig, options);
      if (!capabilityValidation.isValid) {
        return {
          addresses: [],
          error: capabilityValidation.errors.join('; '),
        };
      }
      
      // Validate options against chain configuration
      const validation = validateWalletGenerationOptions(options, resolvedConfig);

      if (!validation.isValid) {
        return {
          addresses: [],
          error: validation.errors.join('; '),
        };
      }

      // Create generator for the chain
      const generator = this.generatorFactory.createGenerator(options.chainId, resolvedConfig);

      // Check if constraints are specified (vanity address generation)
      if (options.prefix || options.suffix) {
        // Use constraint-based generation (potentially with workers)
        const constraintOptions: ConstraintOptions = {
          ...options,
          maxAttempts: options.maxAttempts ?? (options.mnemonic ? 1 : 1000000),
        };

        // Use worker threads if available and beneficial
        if (this.workerManager && (options.prefix || options.suffix)) {
          await this.ensureWorkerManagerInitialized();
          const result = await this.workerManager.generateWithConstraints(constraintOptions);
          
          return this.vanityResultToWalletResult(result);
        } else {
          const result = await this.generateWithConstraints(constraintOptions);
          return this.vanityResultToWalletResult(result);
        }
      }

      // Standard generation (potentially with workers for multiple addresses)
      if (this.workerManager && options.numberOfAddresses && options.numberOfAddresses > 1) {
        await this.ensureWorkerManagerInitialized();
        return await this.workerManager.generateWallet(options);
      } else {
        return await generator.generateWallet(options);
      }
    } catch (error) {
      return {
        addresses: [],
        error: `Wallet generation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Generate wallet with constraints (vanity address generation)
   * @param options Constraint-based generation options
   * @returns Promise resolving to vanity search result
   */
  async generateWithConstraints(
    options: ConstraintOptions,
    shouldStop?: () => boolean,
  ): Promise<VanitySearchResult> {
    let attempts = 0;
    const { prefix, suffix, maxAttempts = 1000000, onProgress } = options;

    try {
      // Load chain configuration first
      const chainConfig = await this.chainConfigService.loadChainConfig(options.chainId);
      const resolvedConfig = this.resolveConfigForGeneration(chainConfig, options.format);

      // Validate generator capabilities with actual chain config
      const capabilityValidation = this.generatorFactory.validateGeneratorCapabilitiesWithConfig(options.chainId, chainConfig, options);
      if (!capabilityValidation.isValid) {
        return {
          found: false,
          attempts: 0,
          wallet: {
            addresses: [],
            error: capabilityValidation.errors.join('; '),
          },
        };
      }
      
      // Validate options
      const validation = validateWalletGenerationOptions(options, resolvedConfig);
      if (!validation.isValid) {
        return {
          found: false,
          attempts: 0,
          wallet: {
            addresses: [],
            error: validation.errors.join('; '),
          },
        };
      }

      const generator = this.generatorFactory.createGenerator(options.chainId, resolvedConfig);
      const baseOptions: WalletGenerationOptions = {
        chainId: options.chainId,
        format: options.format,
        mnemonic: options.mnemonic,
        numberOfAddresses: options.numberOfAddresses,
      };

      // Generate wallets until constraints are met
      while (attempts < maxAttempts && !shouldStop?.()) {
        attempts++;

        // Report progress
        if (attempts % 1000 === 0) {
          onProgress?.(attempts);
        }

        try {
          const wallet = await generator.generateWallet(baseOptions);

          if (wallet.error) {
            return {
              found: false,
              attempts,
              wallet,
            };
          }

          const addresses = wallet.addresses.map(({ address }) => address);
          const prefixMatches = prefix ? addresses.filter((address) => this.matchesPrefix(
            address, prefix, options.prefixIsCaseSensitive, resolvedConfig,
          )) : undefined;
          const suffixMatches = suffix ? addresses.filter((address) => this.matchesSuffix(
            address, suffix, options.suffixIsCaseSensitive,
          )) : undefined;

          if ((prefixMatches === undefined || prefixMatches.length > 0) &&
              (suffixMatches === undefined || suffixMatches.length > 0)) {
            return { found: true, attempts, prefixMatches, suffixMatches, wallet };
          }
        } catch {
          // Continue trying on generation errors
          continue;
        }
      }

      // Max attempts reached
      return {
        found: false,
        attempts,
        wallet: {
          addresses: [],
          error: `Could not generate address matching constraints after ${attempts} attempts`,
        },
      };
    } catch (error) {
      return {
        found: false,
        attempts,
        wallet: {
          addresses: [],
          error: `Constraint generation failed: ${error instanceof Error ? error.message : String(error)}`,
        },
      };
    }
  }

  /**
   * Validate a mnemonic phrase for a specific chain
   * @param mnemonic Mnemonic phrase to validate
   * @param chainId Chain identifier
   * @returns Promise resolving to validation result
   */
  async validateMnemonic(mnemonic: string, chainId: string): Promise<boolean> {
    try {
      const chainConfig = await this.chainConfigService.loadChainConfig(chainId);
      const generator = this.generatorFactory.createGenerator(chainId, chainConfig);
      return generator.validateMnemonic(mnemonic);
    } catch {
      return false;
    }
  }

  /**
   * Get supported chains
   * @returns Promise resolving to array of supported chain IDs
   */
  async getSupportedChains(): Promise<string[]> {
    return await this.chainConfigService.getAllSupportedChains();
  }

  /**
   * Get chain information
   * @param chainId Chain identifier
   * @returns Promise resolving to chain configuration
   */
  async getChainInfo(chainId: string): Promise<ChainConfig> {
    return await this.chainConfigService.loadChainConfig(chainId);
  }

  /**
   * Check if a chain is supported
   * @param chainId Chain identifier
   * @returns Promise resolving to support status
   */
  async isChainSupported(chainId: string): Promise<boolean> {
    return await this.chainConfigService.validateChainSupport(chainId);
  }

  /**
   * Get available formats for a chain
   * @param chainId Chain identifier
   * @returns Promise resolving to array of format names
   */
  async getAvailableFormats(chainId: string): Promise<string[]> {
    try {
      const chainConfig = await this.chainConfigService.loadChainConfig(chainId);
      const generator = this.generatorFactory.createGenerator(chainId, chainConfig);
      return generator.getAvailableFormats();
    } catch (error) {
      console.warn(`Failed to get available formats for ${chainId}:`, error);
      return [];
    }
  }

  /**
   * Get generator capabilities for a chain
   * @param chainId Chain identifier
   * @returns Promise resolving to capabilities object
   */
  async getGeneratorCapabilities(chainId: string): Promise<GeneratorCapabilities> {
    try {
      // Load the actual chain config to get accurate capabilities
      const chainConfig = await this.chainConfigService.loadChainConfig(chainId);
      const capabilities = this.generatorFactory.getChainCapabilitiesWithConfig(chainId, chainConfig);
      if (!capabilities) {
        throw new Error(`Chain ${chainId} is not supported`);
      }
      return capabilities;
    } catch (error) {
      throw new Error(`Failed to get capabilities for chain ${chainId}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Validate wallet generation options against generator capabilities
   * @param options Wallet generation options
   * @returns Validation result
   */
  async validateGenerationOptions(options: WalletGenerationOptions): Promise<{
    isValid: boolean;
    errors: string[];
    capabilities?: GeneratorCapabilities;
  }> {
    try {
      // Load chain configuration to get accurate validation
      const chainConfig = await this.chainConfigService.loadChainConfig(options.chainId);
      return this.generatorFactory.validateGeneratorCapabilitiesWithConfig(options.chainId, chainConfig, options);
    } catch (error) {
      return {
        isValid: false,
        errors: [`Failed to validate options: ${error instanceof Error ? error.message : String(error)}`]
      };
    }
  }

  /**
   * Resolve chain config for generation (default format when chain defines formats)
   */
  private resolveConfigForGeneration(
    chainConfig: ChainConfig,
    format?: string
  ): ChainConfig {
    return this.chainConfigService.resolveChainFormat(chainConfig, format);
  }

  /**
   * Check if an address matches the prefix constraint
   * @param address Address to check
   * @param prefix Desired prefix
   * @param caseSensitive Whether matching is case-sensitive
   * @param chainConfig Chain configuration
   * @returns Whether the address matches
   */
  private matchesPrefix(
    address: string,
    prefix: string,
    caseSensitive: boolean = false,
    chainConfig: ChainConfig
  ): boolean {
    if (!prefix) return true;
    const startsWithSymbols = chainConfig.startsWith.split('|');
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
  private matchesSuffix(
    address: string,
    suffix: string,
    caseSensitive: boolean = false
  ): boolean {
    if (!suffix) return true;
    
    return caseSensitive 
      ? address.endsWith(suffix)
      : address.toUpperCase().endsWith(suffix.toUpperCase());
  }

  /**
   * Ensure worker manager is initialized
   */
  private async ensureWorkerManagerInitialized(): Promise<void> {
    if (this.workerManager) {
      await (this.workerInitialization ??= this.workerManager.initialize());
    }
  }

  /**
   * Get worker manager statistics
   */
  getWorkerStats(): WorkerPoolStats | undefined {
    return this.workerManager?.getStats();
  }

  /**
   * Shutdown worker manager
   */
  async shutdown(): Promise<void> {
    if (this.workerManager) {
      await this.workerManager.shutdown();
    }
  }

  /**
   * Check if multi-threading is enabled
   */
  isMultiThreadingEnabled(): boolean {
    return !!this.workerManager;
  }

  /**
   * Map vanity search result to wallet result with match metadata for display
   */
  private vanityResultToWalletResult(result: VanitySearchResult): WalletResult {
    return {
      ...(result.wallet ?? { addresses: [] }),
      found: result.found,
      attempts: result.attempts,
      ...(result.prefixMatches && { prefixMatches: result.prefixMatches }),
      ...(result.suffixMatches && { suffixMatches: result.suffixMatches }),
    };
  }
}
