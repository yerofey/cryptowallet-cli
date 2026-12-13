/**
 * Cardano (ADA) wallet generator — master parity via Cardano serialization lib.
 */

import { BaseWalletGenerator } from '../BaseWalletGenerator.js';
import { WalletResult, WalletGenerationOptions, WalletAddress } from '../../../types/wallet.js';
import { ChainConfig } from '../../../types/chain.js';
import bip39 from 'bip39';
import CardanoWasm from '@emurgo/cardano-serialization-lib-nodejs';

export class CardanoWalletGenerator extends BaseWalletGenerator {
  public readonly chainId = 'ADA';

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
        mnemonic = this.generateMnemonic(15);
      }

      if (!this.validateMnemonic(mnemonic)) {
        return {
          addresses: [],
          error: 'Invalid mnemonic phrase',
        };
      }

      const { address, privateKey, byronAddress, stakingKeyHash } = await this.generateAddress(mnemonic, 0);
      const addresses: WalletAddress[] = [
        { index: 0, title: 'Shelley-era base address', address, privateKey },
        {
          index: 1,
          title: 'Byron-era bootstrap address (old style)',
          address: byronAddress,
          breakLine: true,
          show: true,
        },
        { index: 2, title: 'Staking key hash', address: stakingKeyHash, breakLine: true, show: true },
      ];

      return this.createWalletResult(addresses, mnemonic);
    } catch (error) {
      return {
        addresses: [],
        error: `Cardano wallet generation failed: ${error instanceof Error ? error.message : String(error)}`,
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
    byronAddress: string;
    stakingKeyHash: string;
  }> {
    if (index !== 0) {
      throw new Error('Cardano generator supports single Shelley address (index 0) only');
    }

    const entropy = bip39.mnemonicToEntropy(mnemonic);
    const rootKey = CardanoWasm.Bip32PrivateKey.from_bip39_entropy(
      Buffer.from(entropy, 'hex'),
      Buffer.from('')
    );

    const accountKey = rootKey
      .derive(1852 | 0x80000000)
      .derive(1815 | 0x80000000)
      .derive(0 | 0x80000000);

    const utxoPubKey = accountKey.derive(0).derive(0).to_public();
    const stakingKeyHash = accountKey.derive(2).derive(0).to_public().to_raw_key().hash();
    const network = CardanoWasm.NetworkInfo.mainnet();

    const baseAddr = CardanoWasm.BaseAddress.new(
      network.network_id(),
      CardanoWasm.Credential.from_keyhash(utxoPubKey.to_raw_key().hash()),
      CardanoWasm.Credential.from_keyhash(stakingKeyHash)
    );
    const byronAddress = CardanoWasm.ByronAddress.icarus_from_key(utxoPubKey, network.protocol_magic());

    return {
      address: baseAddr.to_address().to_bech32(),
      privateKey: rootKey.to_bech32(),
      byronAddress: byronAddress.to_base58(),
      stakingKeyHash: stakingKeyHash.to_hex(),
    };
  }

  public getSupportedFeatures(): string[] {
    return ['m', 'p', 's'];
  }

  protected override matchesPrefix(address: string, prefix: string, caseSensitive: boolean = false): boolean {
    if (!prefix) return true;

    const addressWithoutPrefix = address.startsWith('addr1')
      ? address.slice(5)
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
