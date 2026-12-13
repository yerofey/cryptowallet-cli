import { describe, expect, it, spyOn } from 'bun:test';
import { createRequire } from 'node:module';
// @ts-ignore - No type definitions available
import StellarHDWallet from 'stellar-hd-wallet';
import chainConfig from '../../../../src/chains/XLM.json';
import { StellarWalletGenerator } from '../../../../src/core/wallet/generators/StellarWalletGenerator.js';
import { GOLDEN_MNEMONIC_12, GOLDEN_MNEMONIC_24 } from '../../../fixtures/golden-mnemonic.js';

// Resolve the same Stellar SDK version as the HD wallet under Bun's isolated install.
const walletRequire = createRequire(import.meta.resolve('stellar-hd-wallet'));
const { Keypair } = walletRequire('@stellar/stellar-base') as {
  Keypair: { fromSecret(secret: string): { publicKey(): string } };
};

describe('StellarWalletGenerator', () => {
  const generator = new StellarWalletGenerator(chainConfig);

  it.each([GOLDEN_MNEMONIC_12, GOLDEN_MNEMONIC_24])('imports an exported private key back to its address', async mnemonic => {
    const result = await generator.generateWallet({ chainId: 'XLM', mnemonic });
    expect(result.error).toBeUndefined();
    expect(result.addresses).toHaveLength(1);

    const { address, privateKey } = result.addresses[0];
    expect(Keypair.fromSecret(privateKey ?? '').publicKey()).toBe(address);
  });

  it('returns a wallet error if key derivation fails', async () => {
    const deriveKey = spyOn(StellarHDWallet.prototype, 'getKeypair').mockImplementationOnce(() => {
      throw new Error('fixture derivation failure');
    });
    try {
      const result = await generator.generateWallet({ chainId: 'XLM', mnemonic: GOLDEN_MNEMONIC_12 });
      expect(result).toEqual({
        addresses: [],
        error: 'Stellar wallet generation failed: fixture derivation failure',
      });
    } finally {
      deriveKey.mockRestore();
    }
  });
});
