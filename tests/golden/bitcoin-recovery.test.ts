import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { base58check, bech32, bech32m } from '@scure/base';
import { BIP32Factory } from 'bip32';
import * as secp256k1 from 'tiny-secp256k1';
import { CryptoWalletSDK } from '../../src/sdk/index.js';
import { GOLDEN_MNEMONIC_12 } from '../fixtures/golden-mnemonic.js';

const bip32 = BIP32Factory(secp256k1);
const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest();
const wif = base58check(sha256);
const tapTweakTag = sha256(Buffer.from('TapTweak'));

// Public test vectors for the first two receiving addresses of account 0.
const vectors = [
  {
    // https://github.com/bitcoin/bips/blob/master/bip-0084.mediawiki#test-vectors
    bip: 'BIP84',
    format: 'bech32',
    network: { wif: 0x80, bip32: { public: 0x04b24746, private: 0x04b2430c } },
    accountKey: 'zprvAdG4iTXWBoARxkkzNpNh8r6Qag3irQB8PzEMkAFeTRXxHpbF9z4QgEvBRmfvqWvGp42t42nvgGpNgYSJA9iefm1yYNZKEm7z6qUWCroSQnE',
    addresses: ['bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu', 'bc1qnjg0jd8228aq7egyzacy8cys3knf9xvrerkf9g'],
  },
  {
    // https://github.com/bitcoin/bips/blob/master/bip-0086.mediawiki#test-vectors
    bip: 'BIP86',
    format: 'taproot',
    network: undefined,
    accountKey: 'xprv9xgqHN7yz9MwCkxsBPN5qetuNdQSUttZNKw1dcYTV4mkaAFiBVGQziHs3NRSWMkCzvgjEe3n9xV8oYywvM8at9yRqyaZVz6TYYhX98VjsUk',
    addresses: [
      'bc1p5cyxnuxmeuwuvkwfem96lqzszd02n6xdcjrs20cac6yqjjwudpxqkedrcr',
      'bc1p4qhjn9zdvkux4e44uhx8tc55attvtyu358kutcqkudyccelu0was9fqzwh',
    ],
  },
] as const;

// Use separate key import and address encoding primitives from the wallet generator.
function recoverAddress(format: 'bech32' | 'taproot', publicKey: Uint8Array): string {
  if (format === 'bech32') {
    const keyHash = createHash('ripemd160').update(sha256(publicKey)).digest();
    return bech32.encode('bc', [0, ...bech32.toWords(keyHash)]);
  }

  const internalKey = publicKey.subarray(1);
  const tweak = sha256(Buffer.concat([tapTweakTag, tapTweakTag, internalKey]));
  const outputKey = secp256k1.xOnlyPointAddTweak(internalKey, tweak);
  if (!outputKey) throw new Error('Invalid Taproot output key');
  return bech32m.encode('bc', [1, ...bech32m.toWords(outputKey.xOnlyPubkey)]);
}

describe('Bitcoin exported key recovery', () => {
  const sdk = new CryptoWalletSDK();

  beforeAll(async () => {
    expect((await sdk.initialize()).success).toBe(true);
  });

  afterAll(async () => {
    await sdk.shutdown();
  });

  for (const { bip, format, network, accountKey, addresses } of vectors) {
    test(`${bip} exports keys that recover both published receiving addresses`, async () => {
      const result = await sdk.generateWallet({ chain: 'BTC', mnemonic: GOLDEN_MNEMONIC_12, format, count: 2 });
      expect(result.success).toBe(true);
      const wallet = result.data;
      if (!wallet?.privateExtendedKey) throw new Error('Missing exported Bitcoin account private key');
      expect(wallet.privateExtendedKey).toBe(accountKey);
      expect(wallet.addresses.map(({ index, address }) => [index, address])).toEqual([...addresses.entries()]);

      const receive = bip32.fromBase58(wallet.privateExtendedKey, network).derive(0);
      for (const [index, expectedAddress] of addresses.entries()) {
        const exportedKey = wallet.addresses[index]?.privateKey;
        if (!exportedKey) throw new Error(`Missing exported Bitcoin private key at index ${index}`);
        const decoded = wif.decode(exportedKey);
        expect(decoded.length).toBe(34);
        expect(decoded[0]).toBe(0x80);
        expect(decoded[33]).toBe(1);

        const privateKey = decoded.subarray(1, 33);
        const child = receive.derive(index);
        const accountDerivedKey = child.privateKey;
        if (!accountDerivedKey) throw new Error(`Missing derived Bitcoin private key at index ${index}`);
        expect(privateKey).toEqual(Uint8Array.from(accountDerivedKey));
        expect(recoverAddress(format, child.publicKey)).toBe(expectedAddress);

        const importedPublicKey = secp256k1.pointFromScalar(privateKey, true);
        if (!importedPublicKey) throw new Error(`Invalid imported Bitcoin key at index ${index}`);
        expect(recoverAddress(format, importedPublicKey)).toBe(expectedAddress);
      }
    });
  }
});
