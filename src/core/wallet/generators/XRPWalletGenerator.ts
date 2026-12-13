/**
 * XRP (Ripple) wallet generator implementation
 * Uses Ripple-specific key derivation and address generation
 */

import { BaseWalletGenerator } from '../BaseWalletGenerator.js';
import { WalletResult, WalletGenerationOptions, WalletAddress } from '../../../types/wallet.js';
import { ChainConfig } from '../../../types/chain.js';
import bip39 from 'bip39';
// @ts-ignore - No type definitions available
import rippleKeypairs from 'ripple-keypairs';
import xrpl from 'xrpl';

const { Wallet: RippleWallet, ECDSA, classicAddressToXAddress } = xrpl;

/**
 * XRP wallet generator using Ripple-specific derivation (master parity)
 */
export class XRPWalletGenerator extends BaseWalletGenerator {
  public readonly chainId = 'XRP';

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

      const { address, privateKey } = await this.generateAddress(mnemonic, 0);
      const addresses: WalletAddress[] = [
        { index: 0, title: 'Classic', address, privateKey },
        {
          index: 1,
          title: 'X-address',
          address: classicAddressToXAddress(address, false, false),
          breakLine: true,
          show: true,
        },
      ];

      return this.createWalletResult(addresses, mnemonic);
    } catch (error) {
      return {
        addresses: [],
        error: `XRP wallet generation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  protected async generateAddress(
    mnemonic: string,
    index: number,
    _format?: string
  ): Promise<{
    address: string;
    privateKey: string;
  }> {
    if (index !== 0) {
      throw new Error('XRP generator supports single address (index 0) only');
    }

    const seed = bip39.mnemonicToSeedSync(mnemonic, '');
    const entropy = seed.subarray(0, 16);
    const base58Seed = rippleKeypairs.generateSeed({
      entropy,
      algorithm: 'ecdsa-secp256k1',
    });
    const wallet = RippleWallet.fromSeed(base58Seed, {
      algorithm: ECDSA.secp256k1,
    });

    return {
      address: wallet.classicAddress,
      privateKey: wallet.privateKey,
    };
  }

  public getSupportedFeatures(): string[] {
    return ['m', 'p', 's'];
  }

  protected override matchesPrefix(address: string, prefix: string, caseSensitive: boolean = false): boolean {
    if (!prefix) return true;

    const addressWithoutPrefix = address.startsWith('r')
      ? address.slice(1)
      : address;

    const targetPrefix = caseSensitive ? prefix : prefix.toLowerCase();
    const addressToCheck = caseSensitive ? addressWithoutPrefix : addressWithoutPrefix.toLowerCase();

    return addressToCheck.startsWith(targetPrefix);
  }

  protected override matchesSuffix(address: string, suffix: string, caseSensitive: boolean = false): boolean {
    if (!suffix) return true;

    const targetSuffix = caseSensitive ? suffix : suffix.toLowerCase();
    const addressToCheck = caseSensitive ? address : address.toLowerCase();

    return addressToCheck.endsWith(targetSuffix);
  }
}
