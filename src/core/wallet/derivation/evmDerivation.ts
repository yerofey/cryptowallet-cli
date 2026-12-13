/**
 * Legacy EVM single-address and indexed-wallet derivation.
 */
import { pbkdf2Sync } from 'node:crypto';
import { BIP32Factory } from 'bip32';
import bip39 from 'bip39';
import { keccak256 } from 'ethereum-cryptography/keccak.js';
import * as ecc from 'tiny-secp256k1';
import unorm from 'unorm';

const bip32 = BIP32Factory(ecc);

function addressHexFromPrivateKey(privateKey: string): string {
  const publicKey = ecc.pointFromScalar(Buffer.from(privateKey, 'hex'), false);
  if (!publicKey) {
    throw new Error('Unable to derive EVM public key');
  }

  return Buffer.from(keccak256(publicKey.subarray(1)).subarray(-20)).toString('hex');
}

function toChecksumAddress(addressHex: string): string {
  const hash = Buffer.from(keccak256(Buffer.from(addressHex, 'ascii'))).toString('hex');
  const checksummed = addressHex.replace(/[a-f]/g, (letter, offset: number) =>
    Number.parseInt(hash.charAt(offset), 16) >= 8 ? letter.toUpperCase() : letter
  );
  return `0x${checksummed}`;
}

export function deriveEvmAddress(
  mnemonic: string,
  index?: number
): { address: string; privateKey: string } {
  // Legacy single-address wallets used BIP44. Indexed wallets used ethereum-bip84's path.
  const path = index === undefined ? "m/44'/60'/0'/0/0" : `m/84'/60'/0'/0/${index}`;
  // The legacy default wallet used a fixed NFKD table, which differs from the runtime's for newer characters.
  const seed = index === undefined
    ? pbkdf2Sync(unorm.nfkd(mnemonic), 'mnemonic', 2048, 64, 'sha512')
    : bip39.mnemonicToSeedSync(mnemonic);
  const child = bip32.fromSeed(seed).derivePath(path);
  if (!child.privateKey) {
    throw new Error('Derived EVM child has no private key');
  }
  const privateKey = Buffer.from(child.privateKey).toString('hex');
  const addressHex = addressHexFromPrivateKey(privateKey);

  return {
    address: index === undefined ? toChecksumAddress(addressHex) : `0x${addressHex}`,
    privateKey,
  };
}
