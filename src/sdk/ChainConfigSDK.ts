/**
 * ChainConfigSDK - SDK class for chain configuration access
 */

import { PACKAGE_VERSION } from '../version.js';
import { ChainConfigService } from '../core/chain/ChainConfigService.js';


import type { 
  SDKChainInfo, 
  SDKFeature, 
  SDKConfig,
  SDKChainListResponse,
  SDKChainInfoResponse
} from '../types/sdk.js';
import type { ChainConfig } from '../types/chain.js';

/**
 * SDK class for accessing chain configuration information
 */
export class ChainConfigSDK {
  private chainService: ChainConfigService;
  // private generatorFactory: WalletGeneratorFactory;
  private initialized = false;

  constructor(config?: SDKConfig) {
    this.chainService = new ChainConfigService(config?.chainsDir);
  }

  /**
   * Initialize the chain configuration SDK
   * @returns Promise resolving to initialization success
   */
  async initialize(): Promise<boolean> {
    try {
      // Validate that we can load chain configurations
      await this.chainService.getAllSupportedChains();
      this.initialized = true;
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get all supported chains with detailed information
   * @returns Promise resolving to chain list response
   */
  async getAllChains(): Promise<SDKChainListResponse> {
    const startTime = Date.now();
    
    try {
      this.ensureInitialized();
      
      const chainIds = await this.chainService.getAllSupportedChains();
      const chains: SDKChainInfo[] = [];

      for (const chainId of chainIds) {
        try {
          const config = await this.chainService.loadChainConfig(chainId);
          const availableFormats = await this.chainService.getAvailableFormats(chainId);
          const supportedFeatures = this.extractSupportedFeatures(config);

          chains.push({
            ...config,
            id: chainId,
            availableFormats,
            supportedFeatures
          });
        } catch {
          // Skip chains that fail to load
          continue;
        }
      }

      return {
        success: true,
        data: chains,
        metadata: {
          duration: Date.now() - startTime,
          version: PACKAGE_VERSION,
          timestamp: Date.now()
        }
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to load chains: ${error instanceof Error ? error.message : String(error)}`,
        metadata: {
          duration: Date.now() - startTime,
          version: PACKAGE_VERSION,
          timestamp: Date.now()
        }
      };
    }
  }

  /**
   * Get detailed information about a specific chain
   * @param chainId Chain identifier
   * @returns Promise resolving to chain info response
   */
  async getChain(chainId: string): Promise<SDKChainInfoResponse> {
    const startTime = Date.now();
    
    try {
      this.ensureInitialized();
      
      const config = await this.chainService.loadChainConfig(chainId);
      const availableFormats = await this.chainService.getAvailableFormats(chainId);
      const supportedFeatures = this.extractSupportedFeatures(config);

      const chainInfo: SDKChainInfo = {
        ...config,
        id: chainId,
        availableFormats,
        supportedFeatures
      };

      return {
        success: true,
        data: chainInfo,
        metadata: {
          duration: Date.now() - startTime,
          version: PACKAGE_VERSION,
          timestamp: Date.now()
        }
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to load chain ${chainId}: ${error instanceof Error ? error.message : String(error)}`,
        metadata: {
          duration: Date.now() - startTime,
          version: PACKAGE_VERSION,
          timestamp: Date.now()
        }
      };
    }
  }

  /**
   * Get supported formats for a specific chain
   * @param chainId Chain identifier
   * @returns Promise resolving to array of format names
   */
  async getSupportedFormats(chainId: string): Promise<string[]> {
    this.ensureInitialized();
    return await this.chainService.getAvailableFormats(chainId);
  }

  /**
   * Validate if a chain is supported
   * @param chainId Chain identifier
   * @returns Boolean indicating support status
   */
  async validateChainSupport(chainId: string): Promise<boolean> {
    this.ensureInitialized();
    return await this.chainService.validateChainSupport(chainId);
  }

  /**
   * Get chain configuration with format resolution
   * @param chainId Chain identifier
   * @param format Optional format to resolve
   * @returns Promise resolving to resolved chain configuration
   */
  async getChainWithFormat(chainId: string, format?: string): Promise<ChainConfig> {
    this.ensureInitialized();
    
    const config = await this.chainService.loadChainConfig(chainId);
    
    if (format) {
      return this.chainService.resolveChainFormat(config, format);
    }
    
    return config;
  }

  /**
   * Search chains by criteria
   * @param criteria Search criteria
   * @returns Promise resolving to matching chain IDs
   */
  async searchChains(criteria: {
    network?: string;
    hasFormats?: boolean;
    supportsMnemonic?: boolean;
    supportsPrefix?: boolean;
    supportsSuffix?: boolean;
    tested?: boolean;
    beta?: boolean;
  }): Promise<string[]> {
    this.ensureInitialized();
    
    const allChains = await this.chainService.getAllSupportedChains();
    const matchingChains: string[] = [];

    for (const chainId of allChains) {
      try {
        const config = await this.chainService.loadChainConfig(chainId);
        const features = this.extractSupportedFeatures(config);

        // Apply filters
        if (criteria.network && config.network !== criteria.network) {
          continue;
        }

        if (criteria.hasFormats !== undefined) {
          const hasFormats = config.formats && Object.keys(config.formats).length > 0;
          if (criteria.hasFormats !== hasFormats) {
            continue;
          }
        }

        if (criteria.supportsMnemonic !== undefined) {
          const supportsMnemonic = features.includes('mnemonic');
          if (criteria.supportsMnemonic !== supportsMnemonic) {
            continue;
          }
        }

        if (criteria.supportsPrefix !== undefined) {
          const supportsPrefix = features.includes('prefix-search');
          if (criteria.supportsPrefix !== supportsPrefix) {
            continue;
          }
        }

        if (criteria.supportsSuffix !== undefined) {
          const supportsSuffix = features.includes('suffix-search');
          if (criteria.supportsSuffix !== supportsSuffix) {
            continue;
          }
        }

        if (criteria.tested !== undefined && config.tested !== criteria.tested) {
          continue;
        }

        if (criteria.beta !== undefined && config.beta !== criteria.beta) {
          continue;
        }

        matchingChains.push(chainId);
      } catch {
        // Skip chains that fail to load
        continue;
      }
    }

    return matchingChains;
  }

  /**
   * Get chains grouped by network type
   * @returns Promise resolving to chains grouped by network
   */
  async getChainsByNetwork(): Promise<Record<string, string[]>> {
    this.ensureInitialized();
    
    const allChains = await this.chainService.getAllSupportedChains();
    const chainsByNetwork: Record<string, string[]> = {};

    for (const chainId of allChains) {
      try {
        const config = await this.chainService.loadChainConfig(chainId);
        const network = config.network ?? 'Unknown';
        (chainsByNetwork[network] ??= []).push(chainId);
      } catch {
        // Skip chains that fail to load
        continue;
      }
    }

    return chainsByNetwork;
  }

  /**
   * Clear configuration cache
   */
  clearCache(): void {
    this.chainService.clearCache();
  }

  /**
   * Check if SDK is initialized
   * @returns Boolean indicating initialization status
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Extract supported features from chain configuration
   * @param config Chain configuration
   * @returns Array of supported features
   */
  private extractSupportedFeatures(config: ChainConfig): SDKFeature[] {
    const features: SDKFeature[] = [];

    // Check if mnemonic is supported
    if (config.flags?.includes('m')) {
      features.push('mnemonic');
    }

    // Check if multiple addresses are supported
    if (config.flags?.includes('n')) {
      features.push('multiple-addresses');
    }

    // Check if prefix search is supported
    if (config.flags?.includes('p')) {
      features.push('prefix-search');
    }

    // Check if suffix search is supported
    if (config.flags?.includes('s')) {
      features.push('suffix-search');
    }

    // Check if format selection is supported
    if (config.formats && Object.keys(config.formats).length > 0) {
      features.push('format-selection');
    }

    // Check if geek mode is supported
    if (config.flags?.includes('g')) {
      features.push('geek-mode');
    }

    return features;
  }

  /**
   * Ensure SDK is initialized
   * @throws Error if SDK is not initialized
   */
  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error('ChainConfigSDK not initialized. Call initialize() first.');
    }
  }
}
