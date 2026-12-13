import { bech32 } from '@scure/base';
import { BIP32Factory } from 'bip32';
import bip39 from 'bip39';
import { ripemd160 } from 'ethereum-cryptography/ripemd160.js';
import { sha256 } from 'ethereum-cryptography/sha256.js';
import * as ecc from 'tiny-secp256k1';

const bip32 = BIP32Factory(ecc);

// Preserve the Binance SDK's accepted wordlists and validation of the supplied phrase.
const legacyWordlists = [
  'english', 'chinese_simplified', 'chinese_traditional', 'korean',
  'french', 'italian', 'spanish', 'japanese',
];

export function deriveBep2Address(mnemonic: string, index: number): { address: string; privateKey: string } {
  const validMnemonic = legacyWordlists.some(language => {
    const wordlist = bip39.wordlists[language];
    return wordlist !== undefined && bip39.validateMnemonic(mnemonic, wordlist);
  });
  if (!validMnemonic) {
    throw new Error('wrong mnemonic format');
  }

  const seed = bip39.mnemonicToSeedSync(mnemonic);
  const child = bip32.fromSeed(seed).derivePath(`m/44'/714'/0'/0/${index}`);
  if (!child.privateKey) {
    throw new Error('child does not have a privateKey');
  }

  const publicKeyHash = ripemd160(sha256(child.publicKey));
  return {
    address: bech32.encode('bnb', bech32.toWords(publicKeyHash)),
    privateKey: Buffer.from(child.privateKey).toString('hex'),
  };
}
