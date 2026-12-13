/**
 * Bitcoin wallet generator implementation
 * Supports all Bitcoin address formats: legacy, segwit, bech32, taproot
 */

import { BaseWalletGenerator } from '../BaseWalletGenerator.js';
import { WalletResult, WalletGenerationOptions, WalletAddress } from '../../../types/wallet.js';
import { ChainConfig, ChainFormat } from '../../../types/chain.js';
// @ts-ignore - No type definitions available
import bip84 from 'bip84';
// @ts-ignore - No type definitions available  
import bip86 from 'bip86';
import { deriveLegacyCoinkeyAddress } from '../derivation/legacyCoinkey.js';

/**
 * Bitcoin wallet generator supporting all address formats
 */
export class BitcoinWalletGenerator extends BaseWalletGenerator {
  public readonly chainId = 'BTC';

  constructor(chainConfig: ChainConfig) {
    super(chainConfig);
  }

  /**
   * Generate Bitcoin wallet with specified options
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
      
      // Determine format to use
      const format = this.getEffectiveFormat(options.format);
      
      // Validate format
      if (format && !this.supportsFormat(format)) {
        return {
          addresses: [],
          error: `Unsupported format: ${format}`,
        };
      }
      
      // Generate addresses
      const numberOfAddresses = options.numberOfAddresses || 1;
      const addresses: WalletAddress[] = [];
      let privateExtendedKey: string | undefined;

      for (let i = 0; i < numberOfAddresses; i++) {
        const addressData = await this.generateAddress(mnemonic, i, format);
        addresses.push({
          index: i,
          address: addressData.address,
          privateKey: addressData.privateKey,
          show: true,
        });
        
        // Store the extended key from the first address
        if (i === 0) {
          privateExtendedKey = addressData.privateExtendedKey;
        }
      }

      return this.createWalletResult(addresses, mnemonic, format, privateExtendedKey);
    } catch (error) {
      return {
        addresses: [],
        error: `Bitcoin wallet generation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Generate a single Bitcoin address with private key
   */
  protected async generateAddress(
    mnemonic: string,
    index: number,
    format?: string
  ): Promise<{
    address: string;
    privateKey: string;
    privateExtendedKey: string;
  }> {
    const effectiveFormat = format || this.chainConfig.defaultFormat || 'bech32';
    
    // Get format configuration
    const formatConfig = this.getFormatConfig(effectiveFormat);
    if (!formatConfig) {
      throw new Error(`Unsupported Bitcoin format: ${effectiveFormat}`);
    }

    if (effectiveFormat === 'legacy') {
      const legacy = deriveLegacyCoinkeyAddress(
        mnemonic,
        index,
        'BTC',
        formatConfig.path
      );
      return legacy;
    }

    const root = effectiveFormat === 'taproot' 
      ? new bip86.fromMnemonic(mnemonic, '')
      : new bip84.fromMnemonic(mnemonic, '');
    
    const child = root.deriveAccount(0);
    const account = effectiveFormat === 'taproot'
      ? new bip86.fromXPrv(child)
      : new bip84.fromZPrv(child);

    // Generate address using the purpose from format config
    const address = account.getAddress(index, false, formatConfig.purpose);
    const privateKey = account.getPrivateKey(index);
    const privateExtendedKey = account.getAccountPrivateKey();

    return {
      address,
      privateKey,
      privateExtendedKey,
    };
  }

  /**
   * Get supported features for Bitcoin
   */
  public getSupportedFeatures(): string[] {
    return ['m', 'n', 'p', 's', 'f', 'g'];
  }

  /**
   * Get format configuration for a specific format
   */
  private getFormatConfig(format: string): ChainFormat | undefined {
    if (!this.chainConfig.formats) {
      return undefined;
    }
    return this.chainConfig.formats[format];
  }
}
