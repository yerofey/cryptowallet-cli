/**
 * TRON (TRX) wallet generator implementation
 * Uses TRON-specific key derivation and address generation
 */

import { BaseWalletGenerator } from '../BaseWalletGenerator.js';
import { WalletResult, WalletGenerationOptions, WalletAddress, WalletValidationResult } from '../../../types/wallet.js';
import { ChainConfig } from '../../../types/chain.js';

/**
 * TRON wallet generator using TRON-specific derivation
 */
export class TronWalletGenerator extends BaseWalletGenerator {
  public readonly chainId = 'TRX';

  constructor(chainConfig: ChainConfig) {
    super(chainConfig);
  }

  protected override validateOptions(options: WalletGenerationOptions): WalletValidationResult {
    const normalized =
      options.chainId === 'TRON'
        ? { ...options, chainId: 'TRX' }
        : options;
    return super.validateOptions(normalized);
  }

  /**
   * Generate TRON wallet with specified options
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
        error: `TRON wallet generation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Generate a single TRON address with private key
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
    if (index !== 0) {
      throw new Error('TRON generator supports single address (index 0) only');
    }

    const TronWeb = (await import('tronweb')).default;
    const wallet = TronWeb.utils.accounts.generateAccountWithMnemonic(mnemonic);

    return {
      address: wallet.address,
      privateKey: wallet.privateKey,
      publicKey: wallet.publicKey,
    };
  }

  /**
   * Get supported features for TRON
   */
  public getSupportedFeatures(): string[] {
    return ['m', 'p', 's'];
  }

  /**
   * Override prefix matching for TRON addresses
   */
  protected override matchesPrefix(address: string, prefix: string, caseSensitive: boolean = false): boolean {
    if (!prefix) return true;
    
    // TRON addresses start with 'T', so we check after that
    const addressWithoutPrefix = address.startsWith('T') 
      ? address.slice(1) 
      : address;
    
    const targetPrefix = caseSensitive ? prefix : prefix.toLowerCase();
    const addressToCheck = caseSensitive ? addressWithoutPrefix : addressWithoutPrefix.toLowerCase();
    
    return addressToCheck.startsWith(targetPrefix);
  }

  /**
   * Override suffix matching for TRON addresses
   */
  protected override matchesSuffix(address: string, suffix: string, caseSensitive: boolean = false): boolean {
    if (!suffix) return true;
    
    const targetSuffix = caseSensitive ? suffix : suffix.toLowerCase();
    const addressToCheck = caseSensitive ? address : address.toLowerCase();
    
    return addressToCheck.endsWith(targetSuffix);
  }
}
