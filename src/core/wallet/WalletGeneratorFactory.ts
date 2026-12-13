/**
 * Factory for creating wallet generators
 */

import { ChainConfig } from '../../types/chain.js';
import { BaseWalletGenerator } from './BaseWalletGenerator.js';
import { WalletGeneratorFactory as IWalletGeneratorFactory, GeneratorRegistry, GeneratorCapabilities } from '../../types/generators.js';
import { WalletGenerationOptions } from '../../types/wallet.js';
// Import generators individually to avoid circular dependencies and import issues
// These will be imported dynamically when needed

/**
 * Registry for storing generator classes
 */
class DefaultGeneratorRegistry implements GeneratorRegistry {
  private generators = new Map<string, new (config: ChainConfig) => BaseWalletGenerator>();

  /**
   * Register a generator class for a chain
   * @param chainId Chain identifier
   * @param generatorClass Generator class constructor
   */
  register(chainId: string, generatorClass: new (config: ChainConfig) => BaseWalletGenerator): void {
    this.generators.set(chainId.toUpperCase(), generatorClass);
  }

  /**
   * Get generator class for a chain
   * @param chainId Chain identifier
   * @returns Generator class constructor or undefined
   */
  get(chainId: string): (new (config: ChainConfig) => BaseWalletGenerator) | undefined {
    return this.generators.get(chainId.toUpperCase());
  }

  /**
   * Check if a generator is registered for a chain
   * @param chainId Chain identifier
   * @returns Whether a generator is registered
   */
  has(chainId: string): boolean {
    return this.generators.has(chainId.toUpperCase());
  }

  /**
   * Get all registered chain IDs
   * @returns Array of registered chain identifiers
   */
  getRegisteredChains(): string[] {
    return Array.from(this.generators.keys());
  }

  /**
   * Clear all registered generators
   */
  clear(): void {
    this.generators.clear();
  }
}

/**
 * Factory for creating wallet generators based on chain configuration
 */
export class WalletGeneratorFactory implements IWalletGeneratorFactory {
  private registry: GeneratorRegistry;
  private unavailableGenerators = new Set<string>();

  constructor(registry?: GeneratorRegistry) {
    this.registry = registry || new DefaultGeneratorRegistry();
  }

  /**
   * Create a wallet generator for the specified chain
   * @param chainId Chain identifier
   * @param chainConfig Chain configuration
   * @returns Wallet generator instance
   */
  createGenerator(chainId: string, chainConfig: ChainConfig): BaseWalletGenerator {
    const GeneratorClass = this.registry.get(chainId);
    
    if (!GeneratorClass) {
      throw new Error(this.getUnavailableGeneratorError(chainId) ?? `No generator registered for chain: ${chainId}`);
    }

    try {
      // Special handling for generators that need chainId
      if (GeneratorClass.name === 'EVMWalletGenerator') {
        // @ts-ignore - We know EVMWalletGenerator accepts chainId
        return new GeneratorClass(chainConfig, chainId);
      }
      
      return new GeneratorClass(chainConfig);
    } catch (error) {
      throw new Error(`Failed to create generator for chain ${chainId}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Get all supported chain IDs
   * @returns Array of supported chain identifiers
   */
  getSupportedChains(): string[] {
    return this.registry.getRegisteredChains();
  }

  /**
   * Check if a chain is supported
   * @param chainId Chain identifier to check
   * @returns Whether the chain is supported
   */
  isChainSupported(chainId: string): boolean {
    return this.registry.has(chainId);
  }

  /**
   * Register a generator for a chain
   * @param chainId Chain identifier
   * @param generatorClass Generator class constructor
   */
  registerGenerator(chainId: string, generatorClass: new (config: ChainConfig) => BaseWalletGenerator): void {
    this.registry.register(chainId, generatorClass);
    this.unavailableGenerators.delete(chainId.toUpperCase());
  }

  recordGeneratorLoadFailure(chainId: string): void {
    this.unavailableGenerators.add(chainId.toUpperCase());
  }

  private getUnavailableGeneratorError(chainId: string): string | undefined {
    return this.unavailableGenerators.has(chainId.toUpperCase())
      ? `Failed to load wallet generator for chain ${chainId}`
      : undefined;
  }

  /**
   * Get the registry instance
   * @returns Generator registry
   */
  getRegistry(): GeneratorRegistry {
    return this.registry;
  }

  /**
   * Create a new factory with a fresh registry
   * @returns New factory instance
   */
  static create(): WalletGeneratorFactory {
    return new WalletGeneratorFactory();
  }

  /**
   * Create a factory with pre-registered generators
   * @param generators Map of chain IDs to generator classes
   * @returns Factory instance with registered generators
   */
  static createWithGenerators(
    generators: Map<string, new (config: ChainConfig) => BaseWalletGenerator>
  ): WalletGeneratorFactory {
    const factory = new WalletGeneratorFactory();
    
    for (const [chainId, generatorClass] of generators) {
      factory.registerGenerator(chainId, generatorClass);
    }
    
    return factory;
  }

  /**
   * Validate that a generator supports the requested options
   * @param chainId Chain identifier
   * @param options Wallet generation options
   * @returns Validation result with details
   */
  validateGeneratorCapabilities(chainId: string, options: WalletGenerationOptions): {
    isValid: boolean;
    errors: string[];
    capabilities?: GeneratorCapabilities;
  } {
    const errors: string[] = [];
    
    try {
      if (!this.isChainSupported(chainId)) {
        errors.push(this.getUnavailableGeneratorError(chainId) ?? `Chain ${chainId} is not supported`);
        return { isValid: false, errors };
      }

      // Use basic capabilities without formats for this validation
      // Format validation should be done separately with actual chain config
      const capabilities = this.getChainCapabilities(chainId);
      if (!capabilities) {
        errors.push(`Cannot get capabilities for chain ${chainId}`);
        return { isValid: false, errors };
      }

      // Validate mnemonic support
      if (options.mnemonic && !capabilities.supportsMnemonic) {
        errors.push(`Chain ${chainId} does not support mnemonic-based generation`);
      }

      // Validate multiple addresses support
      if (options.numberOfAddresses && options.numberOfAddresses > 1 && !capabilities.supportsMultipleAddresses) {
        errors.push(`Chain ${chainId} does not support multiple address generation`);
      }

      // Validate prefix support
      if (options.prefix && !capabilities.supportsPrefix) {
        errors.push(`Chain ${chainId} does not support prefix constraints`);
      }

      // Validate suffix support
      if (options.suffix && !capabilities.supportsSuffix) {
        errors.push(`Chain ${chainId} does not support suffix constraints`);
      }

      // Validate format support
      if (options.format && !capabilities.supportsFormats) {
        errors.push(`Chain ${chainId} does not support format selection`);
      } else if (options.format && !capabilities.availableFormats.includes(options.format)) {
        errors.push(`Chain ${chainId} does not support format '${options.format}'. Available formats: ${capabilities.availableFormats.join(', ')}`);
      }

      // Validate max addresses limit
      if (capabilities.maxAddresses && options.numberOfAddresses && options.numberOfAddresses > capabilities.maxAddresses) {
        errors.push(`Chain ${chainId} supports maximum ${capabilities.maxAddresses} addresses per generation`);
      }

      return {
        isValid: errors.length === 0,
        errors,
        capabilities,
      };
    } catch (error) {
      errors.push(`Failed to validate capabilities for chain ${chainId}: ${error instanceof Error ? error.message : String(error)}`);
      return { isValid: false, errors };
    }
  }

  /**
   * Validate generator capabilities with actual chain configuration
   * @param chainId Chain identifier
   * @param chainConfig Chain configuration
   * @param options Wallet generation options
   * @returns Validation result with details
   */
  validateGeneratorCapabilitiesWithConfig(chainId: string, chainConfig: ChainConfig, options: WalletGenerationOptions): {
    isValid: boolean;
    errors: string[];
    capabilities?: GeneratorCapabilities;
  } {
    const errors: string[] = [];
    
    try {
      if (!this.isChainSupported(chainId)) {
        errors.push(this.getUnavailableGeneratorError(chainId) ?? `Chain ${chainId} is not supported`);
        return { isValid: false, errors };
      }

      const generator = this.createGenerator(chainId, chainConfig);
      const capabilities = generator.getCapabilities();

      // Validate mnemonic support
      if (options.mnemonic && !capabilities.supportsMnemonic) {
        errors.push(`Chain ${chainId} does not support custom mnemonic`);
      }

      // Validate multiple addresses support
      if (options.numberOfAddresses && options.numberOfAddresses > 1 && !capabilities.supportsMultipleAddresses) {
        errors.push(`Chain ${chainId} does not support multiple addresses`);
      }

      // Validate prefix support
      if (options.prefix && !capabilities.supportsPrefix) {
        errors.push(`Chain ${chainId} does not support prefix constraints`);
      }

      // Validate suffix support
      if (options.suffix && !capabilities.supportsSuffix) {
        errors.push(`Chain ${chainId} does not support suffix constraints`);
      }

      // Validate format support
      if (options.format && !capabilities.supportsFormats) {
        errors.push(`Chain ${chainId} does not support format selection`);
      } else if (options.format && !capabilities.availableFormats.includes(options.format)) {
        errors.push(`Chain ${chainId} does not support format '${options.format}'. Available formats: ${capabilities.availableFormats.join(', ')}`);
      }

      // Validate max addresses limit
      if (capabilities.maxAddresses && options.numberOfAddresses && options.numberOfAddresses > capabilities.maxAddresses) {
        errors.push(`Chain ${chainId} supports maximum ${capabilities.maxAddresses} addresses per generation`);
      }

      return {
        isValid: errors.length === 0,
        errors,
        capabilities,
      };
    } catch (error) {
      errors.push(`Validation failed: ${error instanceof Error ? error.message : String(error)}`);
      return { isValid: false, errors };
    }
  }

  /**
   * Get capabilities for a specific chain
   * @param chainId Chain identifier
   * @returns Generator capabilities or null if chain not supported
   */
  getChainCapabilities(chainId: string): GeneratorCapabilities | null {
    try {
      if (!this.isChainSupported(chainId)) {
        return null;
      }

      const dummyConfig: ChainConfig = {
        title: 'Capability probe',
        startsWith: '',
        prefixTest: '.*',
        flags: [],
      };

      const generator = this.createGenerator(chainId, dummyConfig);
      return generator.getCapabilities();
    } catch {
      return null;
    }
  }

  /**
   * Get generator capabilities with actual chain configuration
   * @param chainId Chain identifier
   * @param chainConfig Chain configuration
   * @returns Generator capabilities or null if chain not supported
   */
  getChainCapabilitiesWithConfig(chainId: string, chainConfig: ChainConfig): GeneratorCapabilities | null {
    try {
      if (!this.isChainSupported(chainId)) {
        return null;
      }

      const generator = this.createGenerator(chainId, chainConfig);
      return generator.getCapabilities();
    } catch {
      return null;
    }
  }

  /**
   * Validate that a generator class implements the required interface
   * @param generatorClass Generator class to validate
   * @returns Whether the class is valid
   */
  static validateGeneratorClass(generatorClass: new (config: ChainConfig) => BaseWalletGenerator): boolean {
    try {
      // Create a dummy config for validation
      const dummyConfig: ChainConfig = {
        title: 'Test',
        startsWith: 'test',
        prefixTest: '[a-z]',
        flags: [],
      };

      const instance = new generatorClass(dummyConfig);
      
      // Check required properties and methods
      return (
        typeof instance.chainId === 'string' &&
        typeof instance.generateWallet === 'function' &&
        typeof instance.validateMnemonic === 'function' &&
        typeof instance.getSupportedFeatures === 'function'
      );
    } catch {
      return false;
    }
  }
}

/**
 * Create and configure the default factory with all generators
 * This function dynamically imports generators to avoid import issues
 */
export async function createDefaultWalletGeneratorFactory(): Promise<WalletGeneratorFactory> {
  const factory = WalletGeneratorFactory.create();
  
  try {
    // Dynamically import generators to avoid import issues during testing
    const { BitcoinWalletGenerator } = await import('./generators/BitcoinWalletGenerator.js');
    const { EVMWalletGenerator } = await import('./generators/EVMWalletGenerator.js');
    
    // Register Bitcoin only (coinkey script chains use CoinkeyWalletGenerator)
    factory.registerGenerator('BTC', BitcoinWalletGenerator);
    
    // Register EVM-compatible chains
    factory.registerGenerator('ETH', EVMWalletGenerator);
    factory.registerGenerator('ETC', EVMWalletGenerator);
    factory.registerGenerator('BNB', EVMWalletGenerator);
    factory.registerGenerator('EVM', EVMWalletGenerator);
    factory.registerGenerator('PLS', EVMWalletGenerator);

    try {
      const { CoinkeyWalletGenerator } = await import('./generators/CoinkeyWalletGenerator.js');
      const chains = ['BCH', 'BLK', 'BTG', 'DASH', 'DCR', 'DGB', 'MONA', 'NBT', 'NMC', 'PPC', 'QTUM', 'RDD', 'VIA', 'VTC', 'ZEC'];
      for (const coinkeyChain of chains) {
        const Generator = class extends CoinkeyWalletGenerator {
          constructor(config: ChainConfig) {
            super(config, coinkeyChain);
          }
        };
        factory.registerGenerator(coinkeyChain, Generator);
      }
    } catch (error) {
      console.warn('Failed to load CoinkeyWalletGenerator:', error);
    }

    try {
      const { HarmonyWalletGenerator } = await import('./generators/HarmonyWalletGenerator.js');
      factory.registerGenerator('ONE', HarmonyWalletGenerator);
    } catch (error) {
      console.warn('Failed to load HarmonyWalletGenerator:', error);
    }

    // Try to import other generators, but don't fail if they have issues
    try {
      const { LitecoinWalletGenerator } = await import('./generators/LitecoinWalletGenerator.js');
      factory.registerGenerator('LTC', LitecoinWalletGenerator);
    } catch (error) {
      console.warn('Failed to load LitecoinWalletGenerator:', error);
      factory.recordGeneratorLoadFailure('LTC');
    }
    
    try {
      const { DogecoinWalletGenerator } = await import('./generators/DogecoinWalletGenerator.js');
      factory.registerGenerator('DOGE', DogecoinWalletGenerator);
    } catch (error) {
      console.warn('Failed to load DogecoinWalletGenerator:', error);
      factory.recordGeneratorLoadFailure('DOGE');
    }
    
    try {
      const { SolanaWalletGenerator } = await import('./generators/SolanaWalletGenerator.js');
      factory.registerGenerator('SOL', SolanaWalletGenerator);
    } catch (error) {
      console.warn('Failed to load SolanaWalletGenerator:', error);
    }
    
    try {
      const { TONWalletGenerator } = await import('./generators/TONWalletGenerator.js');
      factory.registerGenerator('TON', TONWalletGenerator);
    } catch (error) {
      console.warn('Failed to load TONWalletGenerator:', error);
    }
    
    try {
      const { CardanoWalletGenerator } = await import('./generators/CardanoWalletGenerator.js');
      factory.registerGenerator('ADA', CardanoWalletGenerator);
    } catch (error) {
      console.warn('Failed to load CardanoWalletGenerator:', error);
    }
    
    try {
      const { XRPWalletGenerator } = await import('./generators/XRPWalletGenerator.js');
      factory.registerGenerator('XRP', XRPWalletGenerator);
    } catch (error) {
      console.warn('Failed to load XRPWalletGenerator:', error);
    }
    
    try {
      const { StellarWalletGenerator } = await import('./generators/StellarWalletGenerator.js');
      factory.registerGenerator('XLM', StellarWalletGenerator);
    } catch (error) {
      console.warn('Failed to load StellarWalletGenerator:', error);
    }
    
    try {
      const { TronWalletGenerator } = await import('./generators/TronWalletGenerator.js');
      factory.registerGenerator('TRON', TronWalletGenerator);
      factory.registerGenerator('TRX', TronWalletGenerator);
    } catch (error) {
      console.warn('Failed to load TronWalletGenerator:', error);
    }
    
    try {
      const { SuiWalletGenerator } = await import('./generators/SuiWalletGenerator.js');
      factory.registerGenerator('SUI', SuiWalletGenerator);
    } catch (error) {
      console.warn('Failed to load SuiWalletGenerator:', error);
    }
    
    try {
      const { TezosWalletGenerator } = await import('./generators/TezosWalletGenerator.js');
      factory.registerGenerator('XTZ', TezosWalletGenerator);
    } catch (error) {
      console.warn('Failed to load TezosWalletGenerator:', error);
    }
    
  } catch (error) {
    console.error('Failed to load core generators:', error);
  }
  
  return factory;
}

/**
 * Default factory instance with pre-registered generators
 * Note: This is created synchronously for backward compatibility
 */
export const defaultWalletGeneratorFactory = WalletGeneratorFactory.create();

/**
 * Export the registry class for external use
 */
export { DefaultGeneratorRegistry };
