/**
 * TON (The Open Network) wallet generator implementation
 * Supports multiple wallet formats (V2R1, V2R2, V3R1, V3R2, V4R1, V4R2, V5R1, W5, etc.)
 */

import { BaseWalletGenerator } from '../BaseWalletGenerator.js';
import { WalletResult, WalletGenerationOptions, WalletAddress } from '../../../types/wallet.js';
import { ChainConfig } from '../../../types/chain.js';
import { mnemonicNew, mnemonicToPrivateKey, mnemonicValidate } from '@ton/crypto';
import { WalletContractV5R1 } from '@ton/ton';
import { deriveLegacyTonWalletAddress } from '../derivation/tonWalletAddress.js';

/**
 * TON wallet generator supporting multiple wallet contract versions
 */
export class TONWalletGenerator extends BaseWalletGenerator {
  public readonly chainId = 'TON';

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
      const providedMnemonic = options.mnemonic?.trim();
      if (providedMnemonic && !(await mnemonicValidate(providedMnemonic.split(/\s+/)))) {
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

      const mnemonic = providedMnemonic || (await mnemonicNew(12)).join(' ');
      const { address, title, alternate } = await this.generateAddress(mnemonic, 0, format);
      const addresses: WalletAddress[] = [{ index: 0, address, title }];
      if (alternate) {
        addresses.push({
          index: 1,
          ...alternate,
          breakLine: true,
          show: true,
        });
      }

      return this.createWalletResult(addresses, mnemonic, format);
    } catch (error) {
      return {
        addresses: [],
        error: `TON wallet generation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  protected async generateAddress(
    mnemonic: string,
    _index: number,
    format?: string
  ): Promise<{
    address: string;
    title: string;
    alternate?: { address: string; title: string };
  }> {
    const effectiveFormat = format || this.chainConfig.defaultFormat || 'W5';
    const words = mnemonic.trim().split(/\s+/);
    const keyPair = await mnemonicToPrivateKey(words);
    const walletFormat = effectiveFormat.toLowerCase();

    if (walletFormat === 'v5r1' || walletFormat === 'w5') {
      const walletV5 = WalletContractV5R1.create({
        workchain: 0,
        publicKey: keyPair.publicKey,
      });
      return {
        address: walletV5.address.toString({
          bounceable: false,
          urlSafe: true,
          testOnly: false,
        }),
        title: 'W5 - v5R1 (UQ): best for wallets (non-bounceable)',
        alternate: {
          address: walletV5.address.toString({ bounceable: true, urlSafe: true, testOnly: false }),
          title: 'W5 - v5R1 (EQ): best for smart contracts (bounceable)',
        },
      };
    }

    const address = deriveLegacyTonWalletAddress(walletFormat, keyPair.publicKey);
    if (!address) {
      throw new Error(`Unsupported TON format: ${effectiveFormat}`);
    }

    const bounceable = address.toString({ bounceable: true, urlSafe: true, testOnly: false });

    if (walletFormat !== 'v4r2') {
      return { address: bounceable, title: walletFormat.replace('r', 'R') };
    }

    return {
      address: address.toString({ bounceable: false, urlSafe: true, testOnly: false }),
      title: 'v4R2 (UQ): best for wallets (non-bounceable)',
      alternate: {
        address: bounceable,
        title: 'v4R2 (EQ): best for smart contracts (bounceable)',
      },
    };
  }

  public override validateMnemonic(mnemonic: string): boolean {
    // The base API checks the shape synchronously. TON checks the seed in generateWallet.
    const words = mnemonic.trim().split(/\s+/);
    return words.length === 12 || words.length === 24;
  }

  public getSupportedFeatures(): string[] {
    return ['m', 'p', 's', 'f'];
  }

  protected override matchesPrefix(address: string, prefix: string, caseSensitive: boolean = false): boolean {
    if (!prefix) return true;

    const addressWithoutPrefix = address.startsWith('EQ') || address.startsWith('UQ')
      ? address.slice(2)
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
