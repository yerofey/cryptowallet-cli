/**
 * Legacy BIP44 address derivation via coinkey (master parity for BTC/LTC/DOGE legacy).
 */
import { BIP32Factory } from 'bip32';
import * as ecc from 'tiny-secp256k1';
// @ts-ignore - no types
import coininfo from 'coininfo';
// @ts-ignore - no types
import CoinKey from 'coinkey';
import bip39 from 'bip39';

const bip32 = BIP32Factory(ecc);

type LegacyCoin = 'BTC' | 'LTC' | 'DOGE';

const DEFAULT_PATHS: Record<LegacyCoin, string> = {
  BTC: "m/44'/0'",
  LTC: "m/44'/2'",
  DOGE: "m/44'/3'",
};

function coinVersions(chain: LegacyCoin) {
  switch (chain) {
    case 'BTC':
      return coininfo.bitcoin.main.versions;
    case 'LTC':
      return coininfo.litecoin.main.versions;
    case 'DOGE':
      return coininfo.dogecoin.main.versions;
    default:
      return coininfo.bitcoin.main.versions;
  }
}

/** Normalize path like master `normalizeLegacyPath`. */
function normalizeLegacyPath(path: string | undefined, fallback: string): string {
  const raw = (path || fallback).trim();
  return raw.endsWith("'") ? raw : `${raw}'`;
}

export function deriveLegacyCoinkeyAddress(
  mnemonic: string,
  index: number,
  chain: LegacyCoin,
  path?: string
): { address: string; privateKey: string; privateExtendedKey: string } {
  const seed = bip39.mnemonicToSeedSync(mnemonic);
  const coinPath = normalizeLegacyPath(path, DEFAULT_PATHS[chain]);
  const accountNode = bip32.fromSeed(seed).derivePath(`${coinPath}/0'`);
  const child = accountNode.derive(0).derive(index);
  const key = new CoinKey(child.privateKey, coinVersions(chain));
  key.compressed = true;

  return {
    address: key.publicAddress,
    privateKey: key.privateWif,
    privateExtendedKey: accountNode.toBase58(),
  };
}
