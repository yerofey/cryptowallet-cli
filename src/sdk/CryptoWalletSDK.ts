/**
 * CryptoWalletSDK - Main SDK class for wallet generation
 */

import { WalletGenerationService } from '../core/wallet/WalletGenerationService.js';
import { PACKAGE_VERSION } from '../version.js';
import { ChainConfigService } from '../core/chain/ChainConfigService.js';
import { WalletGeneratorFactory, createDefaultWalletGeneratorFactory } from '../core/wallet/WalletGeneratorFactory.js';
import { MnemonicService, type MnemonicResult } from '../core/services/MnemonicService.js';
import { wordlists } from 'bip39';
import type { GeneratorCapabilities } from '../types/generators.js';
import type { WorkerManagerConfig, WorkerPoolStats } from '../types/workers.js';

import type { 
  SDKWalletOptions, 
  SDKMnemonicOptions, 
  SDKValidationOptions,
  SDKConfig,
  SDKInitResult,
  SDKWalletResponse,
  SDKMnemonicValidationResponse
} from '../types/sdk.js';
import type { WalletGenerationOptions } from '../types/wallet.js';
import type { ChainConfig } from '../types/chain.js';

/**
 * Main SDK class for cryptocurrency wallet generation
 */
export class CryptoWalletSDK {
  private walletService: WalletGenerationService;
  private chainService: ChainConfigService;
  private readonly workerConfig?: WorkerManagerConfig;
  private initialization?: Promise<SDKInitResult>;
  private mnemonicService: MnemonicService;
  private initialized = false;

  constructor(config?: SDKConfig) {
    // Initialize services
    this.chainService = new ChainConfigService(config?.chainsDir);
    this.mnemonicService = new MnemonicService();
    if (config?.defaultThreads && config.defaultThreads > 1) {
      this.workerConfig = { numWorkers: config.defaultThreads, chainsDir: config.chainsDir, debug: config.debug };
    }
    this.walletService = new WalletGenerationService(this.chainService, new WalletGeneratorFactory());
  }

  async initialize(): Promise<SDKInitResult> {
    const result = await (this.initialization ??= this.initializeServices());
    if (!result.success) this.initialization = undefined;
    return result;
  }

  private async initializeServices(): Promise<SDKInitResult> {
    try {
      const chains = await this.chainService.getAllSupportedChains();
      if (!chains.length) throw new Error('No chain configurations found');
      const factory = await createDefaultWalletGeneratorFactory();
      this.walletService = new WalletGenerationService(this.chainService, factory, this.workerConfig);
      this.initialized = true;
      return { success: true, chainsLoaded: chains.length, version: PACKAGE_VERSION };
    } catch (error) {
      return {
        success: false,
        error: `SDK initialization failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Generate a cryptocurrency wallet
   * @param options Wallet generation options
   * @returns Promise resolving to wallet generation response
   */
  async generateWallet(options: SDKWalletOptions): Promise<SDKWalletResponse> {
    const startTime = Date.now();
    
    try {
      this.ensureInitialized();
      
      if (typeof options?.chain !== 'string' || !options.chain.trim()) {
        throw new Error('A chain ticker is required');
      }
      const chainId = await this.chainService.resolveChainId(options.chain);

      const internalOptions: WalletGenerationOptions = {
        chainId,
        format: options.format,
        mnemonic: options.mnemonic,
        numberOfAddresses: options.count ?? 1,
        prefix: options.prefix,
        suffix: options.suffix,
        prefixIsCaseSensitive: options.caseSensitive,
        suffixIsCaseSensitive: options.caseSensitive
      };

      const result = await this.walletService.generateWallet(internalOptions);
      
      return {
        success: !result.error,
        data: result,
        ...(result.error && { error: result.error }),
        metadata: {
          duration: Date.now() - startTime,
          version: PACKAGE_VERSION,
          timestamp: Date.now()
        }
      };
    } catch (error) {
      return {
        success: false,
        error: `Wallet generation failed: ${error instanceof Error ? error.message : String(error)}`,
        metadata: {
          duration: Date.now() - startTime,
          version: PACKAGE_VERSION,
          timestamp: Date.now()
        }
      };
    }
  }

  /**
   * Generate a mnemonic phrase
   * @param options Mnemonic generation options
   * @returns Promise resolving to mnemonic phrase
   */
  async generateMnemonic(options?: SDKMnemonicOptions): Promise<string> {
    const length = options?.length;
    const language = options?.language ?? 'english';
    const chainId = options?.chain ?? 'BTC';
    
    const result = await this.mnemonicService.generateMnemonic({
      chainId,
      length,
      language
    });
    
    return result.mnemonic;
  }

  /**
   * Validate a mnemonic phrase
   * @param mnemonic Mnemonic phrase to validate
   * @param options Validation options
   * @returns Promise resolving to validation response
   */
  async validateMnemonic(
    mnemonic: string, 
    options?: SDKValidationOptions
  ): Promise<SDKMnemonicValidationResponse> {
    try {
      this.ensureInitialized();
      
      const chainId = options?.chain ? await this.chainService.resolveChainId(options.chain) : 'BTC';
      const words = mnemonic.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const wordCount = words.length;
      const validWordCount = this.mnemonicService.getSupportedLengths(chainId).includes(wordCount);
      const validWords = wordCount > 0 && words.every(word => wordlists['english']?.includes(word));
      const isValid = validWordCount && validWords &&
        await this.mnemonicService.validateMnemonic(words.join(' '), chainId);

      return {
        success: true,
        data: isValid,
        details: {
          wordCount,
          validWordCount,
          validWords,
          validChecksum: isValid
        },
        metadata: {
          version: PACKAGE_VERSION,
          timestamp: Date.now()
        }
      };
    } catch (error) {
      return {
        success: false,
        data: false,
        error: `Mnemonic validation failed: ${error instanceof Error ? error.message : String(error)}`,
        metadata: {
          version: PACKAGE_VERSION,
          timestamp: Date.now()
        }
      };
    }
  }

  /**
   * Get all supported chains
   * @returns Promise resolving to array of supported chain IDs
   */
  async getSupportedChains(): Promise<string[]> {
    this.ensureInitialized();
    return await this.walletService.getSupportedChains();
  }

  /**
   * Get information about a specific chain
   * @param chainId Chain identifier
   * @returns Promise resolving to chain configuration
   */
  async getChainInfo(chainId: string): Promise<ChainConfig> {
    this.ensureInitialized();
    return await this.walletService.getChainInfo(chainId);
  }

  /**
   * Check if a chain is supported
   * @param chainId Chain identifier
   * @returns Promise resolving to support status
   */
  async isChainSupported(chainId: string): Promise<boolean> {
    this.ensureInitialized();
    return await this.walletService.isChainSupported(chainId);
  }

  /**
   * Get available formats for a chain
   * @param chainId Chain identifier
   * @returns Promise resolving to array of format names
   */
  async getAvailableFormats(chainId: string): Promise<string[]> {
    this.ensureInitialized();
    return await this.walletService.getAvailableFormats(chainId);
  }

  /**
   * Get generator capabilities for a chain
   * @param chainId Chain identifier
   * @returns Promise resolving to capabilities object
   */
  async getGeneratorCapabilities(chainId: string): Promise<GeneratorCapabilities> {
    this.ensureInitialized();
    return await this.walletService.getGeneratorCapabilities(chainId);
  }

  /**
   * Get worker statistics (if multi-threading is enabled)
   * @returns Worker statistics or undefined
   */
  getWorkerStats(): WorkerPoolStats | undefined {
    return this.walletService.getWorkerStats();
  }

  /**
   * Check if multi-threading is enabled
   * @returns Boolean indicating multi-threading status
   */
  isMultiThreadingEnabled(): boolean {
    return this.walletService.isMultiThreadingEnabled();
  }

  /**
   * Shutdown the SDK and clean up resources
   * @returns Promise that resolves when shutdown is complete
   */
  async shutdown(): Promise<void> {
    await this.initialization;
    await this.walletService.shutdown();
    this.initialized = false;
    this.initialization = undefined;
  }

  /**
   * Get mnemonic capabilities for a chain
   * @param chainId Chain identifier
   * @returns Promise resolving to mnemonic capabilities
   */
  async getMnemonicCapabilities(chainId: string): Promise<{
    supportedLengths: number[];
    mnemonicType: string;
    isBip39Compatible: boolean;
    supportedLanguages: string[];
    defaultLength: number;
  }> {
    this.ensureInitialized();
    
    const supportedLengths = this.mnemonicService.getSupportedLengths(chainId);
    const mnemonicType = this.mnemonicService.getMnemonicType(chainId);
    
    return {
      supportedLengths,
      mnemonicType,
      isBip39Compatible: mnemonicType === 'bip39' || ['stellar', 'ripple', 'tezos', 'sui'].includes(mnemonicType),
      supportedLanguages: ['english'], // TODO: Add more languages based on chain
      defaultLength: mnemonicType === 'ton' ? 24 : 12
    };
  }

  /**
   * Generate a chain-specific mnemonic with full result details
   * @param options Mnemonic generation options
   * @returns Promise resolving to detailed mnemonic result
   */
  async generateChainMnemonic(options: SDKMnemonicOptions & { chain: string }): Promise<MnemonicResult> {
    this.ensureInitialized();
    
    const result = await this.mnemonicService.generateMnemonic({
      chainId: options.chain,
      length: options.length,
      language: options.language ?? 'english'
    });
    
    return result;
  }

  /**
   * Get SDK version
   * @returns SDK version string
   */
  getVersion(): string {
    return PACKAGE_VERSION;
  }

  /**
   * Check if SDK is initialized
   * @returns Boolean indicating initialization status
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Ensure SDK is initialized
   * @throws Error if SDK is not initialized
   */
  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error('SDK not initialized. Call initialize() first.');
    }
  }
}
