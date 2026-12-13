/**
 * Tezos (XTZ) wallet generator — master parity: random keys via tezos-sign.
 */

import { BaseWalletGenerator } from '../BaseWalletGenerator.js';
import { WalletResult, WalletGenerationOptions, WalletAddress } from '../../../types/wallet.js';
import { ChainConfig } from '../../../types/chain.js';
// @ts-ignore - no types
import tezos from 'tezos-sign';

export class TezosWalletGenerator extends BaseWalletGenerator {
  public readonly chainId = 'XTZ';

  constructor(chainConfig: ChainConfig) {
    super(chainConfig);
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
        error: 'XTZ does not support custom mnemonic',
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
          ...(addressData.publicKey && { publicKey: addressData.publicKey }),
          show: true,
        });
      }

      return { addresses };
    } catch (error) {
      return {
        addresses: [],
        error: `Tezos wallet generation failed: ${error instanceof Error ? error.message : String(error)}`,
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
    publicKey?: string;
  }> {
    const wallet = tezos.generateKeysNoSeed();
    return {
      address: wallet.pkh,
      privateKey: wallet.sk,
      publicKey: wallet.pk,
    };
  }

  public getSupportedFeatures(): string[] {
    return ['p', 's'];
  }

  public override validateMnemonic(_mnemonic: string): boolean {
    return false;
  }
}
