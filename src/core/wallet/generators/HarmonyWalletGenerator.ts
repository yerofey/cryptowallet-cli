import { bech32 } from '@scure/base';
import { BIP32Factory } from 'bip32';
import bip39 from 'bip39';
import { keccak256 } from 'ethereum-cryptography/keccak.js';
import * as ecc from 'tiny-secp256k1';
import { BaseWalletGenerator } from '../BaseWalletGenerator.js';
import type { WalletGenerationOptions, WalletResult } from '../../../types/wallet.js';

const bip32 = BIP32Factory(ecc);

export class HarmonyWalletGenerator extends BaseWalletGenerator {
  public readonly chainId = 'ONE';

  public async generateWallet(options: WalletGenerationOptions): Promise<WalletResult> {
    const validation = this.validateOptions(options);
    if (!validation.isValid) {
      return { addresses: [], error: validation.error };
    }

    try {
      const mnemonic = options.mnemonic?.trim() || this.generateMnemonic();
      const address = await this.generateAddress(mnemonic);
      return this.createWalletResult([{ index: 0, ...address }], mnemonic);
    } catch (error) {
      return {
        addresses: [],
        error: `Harmony wallet generation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  protected async generateAddress(mnemonic: string): Promise<{ address: string; privateKey: string }> {
    const seed = await bip39.mnemonicToSeed(mnemonic);
    const node = bip32.fromSeed(seed).derivePath("m/44'/1023'/0'/0/0");
    if (!node.privateKey) throw new Error('Harmony account has no private key');
    const uncompressed = ecc.pointFromScalar(node.privateKey, false);
    if (!uncompressed) throw new Error('Harmony account has no public key');
    const account = keccak256(uncompressed.subarray(1)).subarray(-20);
    return {
      address: bech32.encode('one', bech32.toWords(account)),
      privateKey: Buffer.from(node.privateKey).toString('hex'),
    };
  }

  public getSupportedFeatures(): string[] {
    return ['m', 'p', 's'];
  }
}
