import { describe, expect, it, spyOn } from 'bun:test';
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import chainConfig from '../../../../src/chains/SUI.json';
import { SuiWalletGenerator } from '../../../../src/core/wallet/generators/SuiWalletGenerator.js';
import { GOLDEN_MNEMONIC_12, GOLDEN_MNEMONIC_24 } from '../../../fixtures/golden-mnemonic.js';

describe('SuiWalletGenerator', () => {
  const generator = new SuiWalletGenerator(chainConfig);

  it.each([GOLDEN_MNEMONIC_12, GOLDEN_MNEMONIC_24])('imports an exported private key back to its address', async mnemonic => {
    const result = await generator.generateWallet({ chainId: 'SUI', mnemonic });
    expect(result.error).toBeUndefined();
    expect(result.addresses).toHaveLength(1);

    const { address, privateKey } = result.addresses[0];
    expect(Ed25519Keypair.fromSecretKey(privateKey ?? '').getPublicKey().toSuiAddress()).toBe(address);
  });

  it('returns a wallet error if key derivation fails', async () => {
    const deriveKey = spyOn(Ed25519Keypair, 'fromSecretKey').mockImplementationOnce(() => {
      throw new Error('fixture derivation failure');
    });
    try {
      const result = await generator.generateWallet({ chainId: 'SUI', mnemonic: GOLDEN_MNEMONIC_12 });
      expect(result).toEqual({
        addresses: [],
        error: 'Sui wallet generation failed: fixture derivation failure',
      });
    } finally {
      deriveKey.mockRestore();
    }
  });
});
