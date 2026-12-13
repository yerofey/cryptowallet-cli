/**
 * EVM wallet generator implementation
 * Supports Ethereum and all EVM-compatible chains
 */

import { BaseWalletGenerator } from '../BaseWalletGenerator.js';
import { WalletResult, WalletGenerationOptions, WalletAddress } from '../../../types/wallet.js';
import { ChainConfig } from '../../../types/chain.js';
import { deriveBep2Address } from '../derivation/bep2Derivation.js';
import { deriveEvmAddress } from '../derivation/evmDerivation.js';

/**
 * EVM wallet generator supporting Ethereum and EVM-compatible chains
 */
export class EVMWalletGenerator extends BaseWalletGenerator {
  public readonly chainId: string;

  constructor(chainConfig: ChainConfig, chainId?: string) {
    super(chainConfig);
    this.chainId = chainId || this.determineChainIdFromConfig(chainConfig);
  }

  private determineChainIdFromConfig(chainConfig: ChainConfig): string {
    const titleToChainId: Record<string, string> = {
      'Ethereum': 'ETH',
      'EVM': 'EVM',
      'Ethereum Classic': 'ETC',
      'Binance Smart Chain': 'BNB',
      'BNB': 'BNB',
      'Binance Coin': 'BNB',
      'PulseChain': 'PLS',
    };

    return titleToChainId[chainConfig.title] || chainConfig.title || 'ETH';
  }

  public async generateWallet(options: WalletGenerationOptions): Promise<WalletResult> {
    const validation = this.validateOptions(options);
    if (!validation.isValid) {
      return {
        addresses: [],
        ...(validation.error && { error: validation.error }),
      };
    }

    try {
      let mnemonic = options.mnemonic;
      if (!mnemonic || mnemonic.trim() === '') {
        mnemonic = this.generateMnemonic();
      }

      if (!this.validateMnemonic(mnemonic)) {
        return {
          addresses: [],
          error: 'Invalid mnemonic phrase',
        };
      }

      const format = this.getEffectiveFormat(options.format);

      if (format && !this.supportsFormat(format)) {
        return {
          addresses: [],
          error: `Unsupported format: ${format}`,
        };
      }

      const requestedCount = options.numberOfAddresses ?? 1;
      const multiple = requestedCount > 1;
      // The legacy BEP2 and EVM multi-address option is an inclusive last index.
      const numberOfAddresses = multiple ? requestedCount + 1 : requestedCount;
      const addresses: WalletAddress[] = [];

      for (let i = 0; i < numberOfAddresses; i++) {
        const addressData = await this.generateAddress(mnemonic, i, format, multiple);
        addresses.push({
          index: i,
          address: addressData.address,
          privateKey: addressData.privateKey,
          ...(addressData.publicKey && { publicKey: addressData.publicKey }),
          show: true,
        });
      }

      return this.createWalletResult(addresses, mnemonic, format);
    } catch (error) {
      return {
        addresses: [],
        error: `EVM wallet generation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  protected async generateAddress(
    mnemonic: string,
    index: number,
    format?: string,
    multiple: boolean = index > 0
  ): Promise<{
    address: string;
    privateKey: string;
    publicKey?: string;
    xpubKey?: string;
  }> {
    const effectiveFormat = format || this.getEffectiveFormat(undefined);

    if (this.chainId === 'BNB' && effectiveFormat === 'BEP2') {
      return deriveBep2Address(mnemonic, index);
    }

    const derived = deriveEvmAddress(mnemonic, multiple ? index : undefined);
    return {
      address: derived.address,
      privateKey: derived.privateKey,
    };
  }

  public getSupportedFeatures(): string[] {
    const features = ['m', 'n', 'p', 's'];

    if (this.chainConfig.formats && Object.keys(this.chainConfig.formats).length > 0) {
      features.push('f');
    }

    return features;
  }

  public override validateMnemonic(mnemonic: string): boolean {
    return super.validateMnemonic(mnemonic);
  }

  protected override generateMnemonic(length: 12 | 15 | 18 | 21 | 24 = 12): string {
    return super.generateMnemonic(length);
  }

  protected override matchesPrefix(address: string, prefix: string, caseSensitive: boolean = false): boolean {
    if (!prefix) return true;

    const addressWithoutPrefix = address.slice(2);
    const targetPrefix = caseSensitive ? prefix : prefix.toLowerCase();
    const addressToCheck = caseSensitive ? addressWithoutPrefix : addressWithoutPrefix.toLowerCase();

    return addressToCheck.startsWith(targetPrefix);
  }

  protected override matchesSuffix(address: string, suffix: string, caseSensitive: boolean = false): boolean {
    if (!suffix) return true;

    const addressWithoutPrefix = address.slice(2);
    const targetSuffix = caseSensitive ? suffix : suffix.toLowerCase();
    const addressToCheck = caseSensitive ? addressWithoutPrefix : addressWithoutPrefix.toLowerCase();

    return addressToCheck.endsWith(targetSuffix);
  }
}
