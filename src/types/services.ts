/**
 * Service layer interfaces and types
 */

import { ChainConfig, ChainValidationResult, FormatResolutionOptions } from './chain.js';
import { WalletResult, WalletGenerationOptions, ConstraintOptions, VanitySearchResult, WalletAddress } from './wallet.js';
import { WorkerPoolConfig, WorkerPoolStats } from './workers.js';

/**
 * Base service interface
 */
export interface BaseService {
  /** Initialize the service */
  initialize(): Promise<void>;
  /** Cleanup service resources */
  cleanup(): Promise<void>;
  /** Check if service is ready */
  isReady(): boolean;
}

/**
 * Chain configuration service interface
 */
export interface ChainConfigService extends BaseService {
  /** Load chain configuration by ID */
  loadChainConfig(chainId: string): Promise<ChainConfig>;
  /** Get all supported chain IDs */
  getAllSupportedChains(): Promise<string[]>;
  /** Get all chain configurations */
  getAllChainConfigs(): Promise<Record<string, ChainConfig>>;
  /** Resolve chain format configuration */
  resolveChainFormat(chainId: string, options: FormatResolutionOptions): Promise<ChainConfig>;
  /** Validate chain support */
  validateChainSupport(chainId: string): Promise<ChainValidationResult>;
  /** Check if chain supports specific feature */
  supportsFeature(chainId: string, feature: string): Promise<boolean>;
  /** Get available formats for a chain */
  getAvailableFormats(chainId: string): Promise<string[]>;
  /** Reload chain configurations */
  reloadConfigurations(): Promise<void>;
}

/**
 * Wallet generation service interface
 */
export interface WalletGenerationService extends BaseService {
  /** Generate a wallet with given options */
  generateWallet(options: WalletGenerationOptions): Promise<WalletResult>;
  /** Generate wallet with constraints (vanity addresses) */
  generateWithConstraints(options: ConstraintOptions): Promise<VanitySearchResult>;
  /** Validate mnemonic phrase */
  validateMnemonic(mnemonic: string, chainId?: string): Promise<boolean>;
  /** Generate mnemonic phrase */
  generateMnemonic(length?: 12 | 15 | 18 | 21 | 24): Promise<string>;
  /** Get supported features for a chain */
  getSupportedFeatures(chainId: string): Promise<string[]>;
}

/**
 * Wallet generator interface (for blockchain-specific implementations)
 */
export interface WalletGenerator {
  /** Chain ID this generator supports */
  readonly chainId: string;
  /** Generate wallet for this chain */
  generateWallet(options: WalletGenerationOptions): Promise<WalletResult>;
  /** Validate mnemonic for this chain */
  validateMnemonic(mnemonic: string): boolean;
  /** Get supported features */
  getSupportedFeatures(): string[];
  /** Check if generator supports specific format */
  supportsFormat(format: string): boolean;
}

/**
 * Output service interface
 */
export interface OutputService extends BaseService {
  /** Format wallet result for console output */
  formatConsoleOutput(result: WalletResult, options: ConsoleOutputOptions): string;
  /** Export wallet result to CSV */
  exportToCsv(result: WalletResult, filename: string): Promise<void>;
  /** Export to CSV, print the master-style result message, and return whether the file was written */
  exportToCsvWithMasterMessage(
    result: WalletResult,
    baseFilename: string,
    hadConsoleOutput: boolean
  ): Promise<boolean>;
  /** Copy result to clipboard */
  copyToClipboard(text: string): Promise<void>;
  /** Generate QR code for address */
  generateQrCode(address: string): Promise<string>;
  /** Format error message for display */
  formatError(error: Error): string;
  /** Display comprehensive error with chain-specific handling and suggestions */
  displayError(error: Error, context?: { chainId?: string; operation?: string }): void;
  /** Display complete wallet result with proper formatting */
  displayWalletResult(result: WalletResult, options?: { showQR?: boolean; chainTitle?: string; format?: string }): void;
  /** Display mnemonic with emoji formatting */
  displayMnemonic(mnemonic: string): void;
  /** Display wallet addresses with emoji formatting */
  displayWalletAddresses(addresses: WalletAddress[], options?: { showQR?: boolean }): void;
  /** Display private key with emoji formatting */
  displayPrivateKey(privateKey: string): void;
  /** Display QR code for address */
  displayQRCode(address: string): void;
  /** Display QR codes for multiple addresses */
  displayQRCodesForAddresses(addresses: WalletAddress[]): void;
  /** Display thread information during generation */
  displayThreadInfo(usedThreads: number, totalThreads: number): void;
  /** Check if multi-threading should be used */
  shouldUseMultiThreading(options: { prefix?: string; suffix?: string; threads?: number }): boolean;
  /** Calculate optimal thread count */
  calculateOptimalThreadCount(requestedThreads?: number, availableThreads?: number): number;
  /** Display chain-specific contextual information */
  displayChainInfo(chainConfig: ChainConfig, format?: string): void;
  /** Display wallet application compatibility and usage instructions */
  displayUsageInstructions(chainConfig: ChainConfig): void;
  /** Display donation information with proper formatting */
  displayDonationInfo(): void;
  /** Display comprehensive contextual information for a wallet */
  displayContextualInfo(chainConfig: ChainConfig, format?: string): void;
  /** Display complete wallet information with all contextual details */
  displayCompleteWalletInfo(result: WalletResult, chainConfig: ChainConfig, options?: CompleteWalletDisplayOptions): boolean;
  /** Format success message */
  formatSuccess(message: string): string;
  /** Format result for clipboard */
  formatForClipboard(result: WalletResult, options?: { includePrivateKeys?: boolean; includeMnemonic?: boolean }): string;
}

/**
 * Worker manager service interface
 */
export interface WorkerManagerService extends BaseService {
  /** Configure worker pool */
  configurePool(config: WorkerPoolConfig): Promise<void>;
  /** Generate wallet using worker threads */
  generateWithWorkers(options: ConstraintOptions): Promise<VanitySearchResult>;
  /** Get worker pool statistics */
  getPoolStats(): WorkerPoolStats;
  /** Terminate all workers */
  terminateAll(): Promise<void>;
}

/**
 * Console output options
 */
export interface ConsoleOutputOptions {
  /** Show geek information */
  showGeek?: boolean;
  /** Show QR codes */
  showQr?: boolean;
  /** Use colored output */
  useColors?: boolean;
  /** Show mnemonic */
  showMnemonic?: boolean;
  /** Show private keys */
  showPrivateKeys?: boolean;
}

/** Customization shared by the CLI wallet display and its templates. */
export interface TemplateOptions {
  useColors?: boolean;
  useEmojis?: boolean;
}

/** Options for the wallet display used by the CLI. */
export interface CompleteWalletDisplayOptions {
  chainId?: string;
  showQR?: boolean;
  format?: string;
  geek?: boolean;
  copy?: boolean;
  numberOfAddresses?: number;
  prefix?: string;
  suffix?: string;
  prefixSupported?: boolean;
  suffixSupported?: boolean;
  mnemonicRequested?: boolean;
  mnemonicSupported?: boolean;
  displayAsText?: boolean;
  templateOptions?: TemplateOptions;
}

/**
 * Service factory interface
 */
export interface ServiceFactory {
  /** Create chain configuration service */
  createChainConfigService(): ChainConfigService;
  /** Create wallet generation service */
  createWalletGenerationService(): WalletGenerationService;
  /** Create output service */
  createOutputService(): OutputService;
  /** Create worker manager service */
  createWorkerManagerService(): WorkerManagerService;
  /** Create wallet generator for specific chain */
  createWalletGenerator(chainId: string): WalletGenerator;
}

/**
 * Service container interface
 */
export interface ServiceContainer {
  /** Register a service */
  register<T extends BaseService>(name: string, service: T): void;
  /** Get a service by name */
  get<T extends BaseService>(name: string): T;
  /** Check if service is registered */
  has(name: string): boolean;
  /** Initialize all services */
  initializeAll(): Promise<void>;
  /** Cleanup all services */
  cleanupAll(): Promise<void>;
}

/**
 * Service configuration
 */
export interface ServiceConfig {
  /** Chain configurations directory */
  chainsDir?: string;
  /** Enable debug logging */
  debug?: boolean;
  /** Default number of worker threads */
  defaultThreads?: number;
  /** Cache configuration */
  cache?: {
    /** Enable caching */
    enabled: boolean;
    /** Cache TTL in milliseconds */
    ttl: number;
    /** Maximum cache size */
    maxSize: number;
  };
}

/**
 * Service health check result
 */
export interface ServiceHealthCheck {
  /** Service name */
  name: string;
  /** Health status */
  status: 'healthy' | 'unhealthy' | 'degraded';
  /** Status message */
  message?: string;
  /** Last check timestamp */
  lastCheck: number;
  /** Response time in milliseconds */
  responseTime?: number;
}

/**
 * Mnemonic generation service types
 */
export interface MnemonicServiceConfig {
  /** Default mnemonic length */
  defaultLength?: 12 | 15 | 18 | 21 | 24;
  /** Default language */
  defaultLanguage?: string;
  /** Chain-specific overrides */
  chainOverrides?: Record<string, {
    defaultLength?: number;
    supportedLengths?: number[];
    mnemonicType?: string;
  }>;
}

/**
 * Chain mnemonic capabilities
 */
export interface ChainMnemonicCapabilities {
  /** Supported mnemonic lengths */
  supportedLengths: number[];
  /** Mnemonic type (bip39, ton, stellar, etc.) */
  mnemonicType: string;
  /** Whether the chain uses BIP39-compatible mnemonics */
  isBip39Compatible: boolean;
  /** Supported languages */
  supportedLanguages: string[];
  /** Default mnemonic length */
  defaultLength: number;
}
