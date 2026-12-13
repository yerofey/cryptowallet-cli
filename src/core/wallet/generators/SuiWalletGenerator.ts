/**
 * Sui wallet generator implementation
 * Uses Sui-specific key derivation and address generation
 */

import { BaseWalletGenerator } from '../BaseWalletGenerator.js';
import { WalletResult, WalletGenerationOptions, WalletAddress } from '../../../types/wallet.js';
import { ChainConfig } from '../../../types/chain.js';
import { mnemonicToSeed } from '../../../utils/crypto.js';
// @ts-ignore - No type definitions available
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
// @ts-ignore - No type definitions available
import { derivePath } from 'ed25519-hd-key';

/**
 * Sui wallet generator using ed25519 key derivation
 */
export class SuiWalletGenerator extends BaseWalletGenerator {
  public readonly chainId = 'SUI';

  constructor(chainConfig: ChainConfig) {
    super(chainConfig);
  }

  /**
   * Generate Sui wallet with specified options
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
        error: `Sui wallet generation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Generate a single Sui address with private key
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
    const seed = await mnemonicToSeed(mnemonic);
    const derivationPath = `m/44'/784'/${index}'/0'/0'`;
    const derivedSeed = derivePath(derivationPath, seed.toString('hex')).key;
    const keypair = Ed25519Keypair.fromSecretKey(derivedSeed);

    return {
      address: keypair.getPublicKey().toSuiAddress(),
      privateKey: keypair.getSecretKey(),
      publicKey: keypair.getPublicKey().toBase64(),
    };
  }

  /**
   * Get supported features for Sui
   */
  public getSupportedFeatures(): string[] {
    return ['m', 'p', 's', 'f'];
  }

  /**
   * Override prefix matching for Sui addresses
   */
  protected override matchesPrefix(address: string, prefix: string, caseSensitive: boolean = false): boolean {
    if (!prefix) return true;
    
    // Sui addresses start with '0x', so we check after that
    const addressWithoutPrefix = address.startsWith('0x') 
      ? address.slice(2) 
      : address;
    
    const targetPrefix = caseSensitive ? prefix : prefix.toLowerCase();
    const addressToCheck = caseSensitive ? addressWithoutPrefix : addressWithoutPrefix.toLowerCase();
    
    return addressToCheck.startsWith(targetPrefix);
  }

  /**
   * Override suffix matching for Sui addresses
   */
  protected override matchesSuffix(address: string, suffix: string, caseSensitive: boolean = false): boolean {
    if (!suffix) return true;
    
    const targetSuffix = caseSensitive ? suffix : suffix.toLowerCase();
    const addressToCheck = caseSensitive ? address : address.toLowerCase();
    
    return addressToCheck.endsWith(targetSuffix);
  }
}
