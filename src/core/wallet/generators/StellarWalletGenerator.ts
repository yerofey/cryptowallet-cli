/**
 * Stellar (XLM) wallet generator implementation
 * Uses Stellar-specific key derivation and address generation
 */

import { BaseWalletGenerator } from '../BaseWalletGenerator.js';
import { WalletResult, WalletGenerationOptions, WalletAddress } from '../../../types/wallet.js';
import { ChainConfig } from '../../../types/chain.js';
// @ts-ignore - No type definitions available
import StellarHDWallet from 'stellar-hd-wallet';

/**
 * Stellar wallet generator using Stellar-specific derivation
 */
export class StellarWalletGenerator extends BaseWalletGenerator {
  public readonly chainId = 'XLM';

  constructor(chainConfig: ChainConfig) {
    super(chainConfig);
  }

  /**
   * Generate Stellar wallet with specified options
   */
  public async generateWallet(options: WalletGenerationOptions): Promise<WalletResult> {
    const validation = this.validateOptions(options);
    if (!validation.isValid) {
      return {
        addresses: [],
        ...(validation.error && { error: validation.error }),
      };
    }

    try {
      // Generate or use provided mnemonic
      let mnemonic = options.mnemonic;
      if (!mnemonic || mnemonic.trim() === '') {
        mnemonic = this.generateMnemonic();
      }
      
      // Validate mnemonic
      if (!this.validateMnemonic(mnemonic)) {
        return {
          addresses: [],
          error: 'Invalid mnemonic phrase',
        };
      }
      
      // Generate addresses
      const numberOfAddresses = options.numberOfAddresses || 1;
      const addresses: WalletAddress[] = [];

      for (let i = 0; i < numberOfAddresses; i++) {
        const addressData = await this.generateAddress(mnemonic, i);
        addresses.push({
          index: i,
          address: addressData.address,
          privateKey: addressData.privateKey,
          ...(addressData.publicKey && { publicKey: addressData.publicKey }),
          show: true,
        });
      }

      return this.createWalletResult(addresses, mnemonic);
    } catch (error) {
      return {
        addresses: [],
        error: `Stellar wallet generation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Generate a single Stellar address with private key
   */
  protected async generateAddress(
    mnemonic: string,
    index: number,
    _format?: string
  ): Promise<{
    address: string;
    privateKey: string;
    publicKey?: string;
  }> {
    const wallet = StellarHDWallet.fromMnemonic(mnemonic);
    const keypair = wallet.getKeypair(index);

    return {
      address: keypair.publicKey(),
      privateKey: keypair.secret(),
      publicKey: keypair.publicKey(),
    };
  }

  /**
   * Get supported features for Stellar
   */
  public getSupportedFeatures(): string[] {
    return ['m', 'p', 's'];
  }

  /**
   * Override prefix matching for Stellar addresses
   */
  protected override matchesPrefix(address: string, prefix: string, caseSensitive: boolean = false): boolean {
    if (!prefix) return true;
    
    // Stellar addresses start with 'G', so we check after that
    const addressWithoutPrefix = address.startsWith('G') 
      ? address.slice(1) 
      : address;
    
    // Stellar addresses are case-sensitive by default, but we respect the caseSensitive parameter
    const targetPrefix = caseSensitive ? prefix : prefix.toUpperCase();
    const addressToCheck = caseSensitive ? addressWithoutPrefix : addressWithoutPrefix.toUpperCase();
    
    return addressToCheck.startsWith(targetPrefix);
  }

  /**
   * Override suffix matching for Stellar addresses
   */
  protected override matchesSuffix(address: string, suffix: string, caseSensitive: boolean = false): boolean {
    if (!suffix) return true;
    
    // Stellar addresses are case-sensitive by default, but we respect the caseSensitive parameter
    const targetSuffix = caseSensitive ? suffix : suffix.toUpperCase();
    const addressToCheck = caseSensitive ? address : address.toUpperCase();
    
    return addressToCheck.endsWith(targetSuffix);
  }
}
