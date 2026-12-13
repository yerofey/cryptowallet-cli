/**
 * Random wallet generator for chains configured with the coinkey script.
 * Uses CoinKey.createRandom — no mnemonic derivation.
 */

import { BaseWalletGenerator } from '../BaseWalletGenerator.js';
import { WalletResult, WalletGenerationOptions, WalletAddress } from '../../../types/wallet.js';
import { ChainConfig } from '../../../types/chain.js';
// @ts-ignore - no types
import coininfo from 'coininfo';
// @ts-ignore - no types
import CoinKey from 'coinkey';

function coinVersions(chainId: string) {
  const info = coininfo(chainId);
  if (!info?.versions) {
    throw new Error(`coininfo has no versions for ${chainId}`);
  }
  return info.versions;
}

export class CoinkeyWalletGenerator extends BaseWalletGenerator {
  public readonly chainId: string;

  constructor(chainConfig: ChainConfig, chainId: string) {
    super(chainConfig);
    this.chainId = chainId;
  }

  public async generateWallet(options: WalletGenerationOptions): Promise<WalletResult> {
    const validation = this.validateOptions(options);
    if (!validation.isValid) {
      return {
        addresses: [],
        ...(validation.error && { error: validation.error }),
      };
    }

    if (options.mnemonic?.trim()) {
      return {
        addresses: [],
        error: `${this.chainId} does not support custom mnemonic`,
      };
    }

    try {
      const numberOfAddresses = options.numberOfAddresses || 1;
      const addresses: WalletAddress[] = [];

      for (let i = 0; i < numberOfAddresses; i++) {
        const addressData = await this.generateAddress('', i);
        addresses.push({
          index: i,
          address: addressData.address,
          privateKey: addressData.privateKey,
          show: true,
        });
      }

      return { addresses };
    } catch (error) {
      return {
        addresses: [],
        error: `${this.chainId} wallet generation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  protected async generateAddress(
    _mnemonic: string,
    _index: number,
    _format?: string
  ): Promise<{
    address: string;
    privateKey: string;
  }> {
    const key = CoinKey.createRandom(coinVersions(this.chainId));
    key.compressed = true;
    return {
      address: key.publicAddress,
      privateKey: key.privateWif,
    };
  }

  public getSupportedFeatures(): string[] {
    return ['p', 's'];
  }

  public override validateMnemonic(_mnemonic: string): boolean {
    return false;
  }
}
