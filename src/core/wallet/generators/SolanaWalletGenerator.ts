/**
 * Solana wallet generator implementation
 * Uses ed25519 key derivation for Solana addresses
 */

import { BaseWalletGenerator } from '../BaseWalletGenerator.js';
import { WalletResult, WalletGenerationOptions, WalletAddress } from '../../../types/wallet.js';
import { ChainConfig } from '../../../types/chain.js';
import { Keypair } from '@solana/web3.js';
import { derivePath } from 'ed25519-hd-key';
import bs58 from 'bs58';
import { mnemonicToSeed } from '../../../utils/crypto.js';

/**
 * Solana wallet generator using ed25519 key derivation
 */
export class SolanaWalletGenerator extends BaseWalletGenerator {
  public readonly chainId = 'SOL';

  constructor(chainConfig: ChainConfig) {
    super(chainConfig);
  }

  /**
   * Generate Solana wallet with specified options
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
        mnemonic = this.generateMnemonic(24);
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
          show: true,
        });
      }

      return this.createWalletResult(addresses, mnemonic);
    } catch (error) {
      return {
        addresses: [],
        error: `Solana wallet generation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Generate a single Solana address with private key
   */
  protected async generateAddress(
    mnemonic: string,
    index: number,
    _format?: string
  ): Promise<{
    address: string;
    privateKey: string;
  }> {
    // Convert mnemonic to seed
    const seed = await mnemonicToSeed(mnemonic);
    
    // Derive key using Solana's standard derivation path
    const derivationPath = `m/44'/501'/${index}'/0'`;
    const derivedSeed = derivePath(derivationPath, seed.toString('hex')).key;
    
    // Create Solana keypair from derived seed
    const keypair = Keypair.fromSeed(derivedSeed);
    
    return {
      address: keypair.publicKey.toBase58(),
      privateKey: bs58.encode(keypair.secretKey),
    };
  }

  /**
   * Get supported features for Solana
   */
  public getSupportedFeatures(): string[] {
    return ['m', 'n', 'p', 's'];
  }

  /**
   * Override prefix matching for Solana addresses
   */
  protected override matchesPrefix(address: string, prefix: string, caseSensitive: boolean = false): boolean {
    if (!prefix) return true;
    
    // Solana addresses don't have a fixed prefix like 0x, so match directly
    const targetPrefix = caseSensitive ? prefix : prefix.toLowerCase();
    const addressToCheck = caseSensitive ? address : address.toLowerCase();
    
    return addressToCheck.startsWith(targetPrefix);
  }

  /**
   * Override suffix matching for Solana addresses
   */
  protected override matchesSuffix(address: string, suffix: string, caseSensitive: boolean = false): boolean {
    if (!suffix) return true;
    
    const targetSuffix = caseSensitive ? suffix : suffix.toLowerCase();
    const addressToCheck = caseSensitive ? address : address.toLowerCase();
    
    return addressToCheck.endsWith(targetSuffix);
  }
}
