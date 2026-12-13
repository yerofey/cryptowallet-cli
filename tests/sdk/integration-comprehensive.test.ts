import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { ChainConfigSDK, CryptoWalletSDK, SDK_VERSION } from '../../src/sdk/index.js';
import { GOLDEN_MNEMONIC_12 } from '../fixtures/golden-mnemonic.js';

const chainsDir = join(import.meta.dir, '../../src/chains');
const walletSDK = new CryptoWalletSDK({ chainsDir, defaultThreads: 2 });
const chainSDK = new ChainConfigSDK({ chainsDir });

beforeAll(async () => {
  const [first, second] = await Promise.all([walletSDK.initialize(), walletSDK.initialize()]);
  expect(first).toEqual(second);
  expect(first.success).toBe(true);
  expect(first.version).toBe(SDK_VERSION);
  expect(walletSDK.isMultiThreadingEnabled()).toBe(true);
  expect(await chainSDK.initialize()).toBe(true);
});

afterAll(async () => {
  await walletSDK.shutdown();
});

describe('SDK integration', () => {
  test('discovers legacy tickers and formats', async () => {
    const result = await chainSDK.getAllChains();
    expect(result.success).toBe(true);
    expect(result.data?.find(chain => chain.id === 'DCR')?.title).toBe('Decred');
    expect(await chainSDK.getSupportedFormats('BTC')).toContain('bech32');
    expect(await chainSDK.validateChainSupport('NO_SUCH_CHAIN')).toBe(false);
    expect(await walletSDK.getSupportedChains()).toContain('ONE');
  });

  test('recovers the fixed BTC wallet and keeps extended private keys separate', async () => {
    const response = await walletSDK.generateWallet({
      chain: ' btc ',
      mnemonic: GOLDEN_MNEMONIC_12,
      format: 'bech32',
      count: 2,
    });
    expect(response.success).toBe(true);
    expect(response.data?.addresses).toHaveLength(2);
    expect(response.data?.addresses[0]?.address).toBe('bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu');
    expect(response.data?.addresses[0]?.xpubKey).toBeUndefined();
    expect(response.data?.privateExtendedKey).toStartWith('zprv');
  }, 30_000);

  test('generates a native TON phrase of the requested length and validates it', async () => {
    const result = await walletSDK.generateChainMnemonic({ chain: 'TON', length: 12 });
    expect(result.metadata?.wordCount).toBe(12);
    expect(result.isBip39Compatible).toBe(false);
    expect(await walletSDK.validateMnemonic(result.mnemonic, { chain: 'TON' })).toMatchObject({
      success: true,
      data: true,
      details: { wordCount: 12, validWordCount: true, validWords: true, validChecksum: true },
    });
  });

  test('distinguishes a bad mnemonic dictionary word from a wrong count', async () => {
    const malformed = GOLDEN_MNEMONIC_12.replace('about', 'notaword');
    const result = await walletSDK.validateMnemonic(malformed);
    expect(result.data).toBe(false);
    expect(result.details).toMatchObject({ wordCount: 12, validWordCount: true, validWords: false });
  });

  test('returns errors for an unknown chain and an invalid count', async () => {
    expect((await walletSDK.generateWallet({ chain: 'NO_SUCH_CHAIN' })).success).toBe(false);
    expect((await walletSDK.generateWallet({ chain: 'BTC', count: 0 })).success).toBe(false);
  });
});
