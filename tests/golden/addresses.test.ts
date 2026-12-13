/**
 * Golden address vectors vs master (expected-addresses.json).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ChainConfigService } from '../../src/core/chain/ChainConfigService.js';
import { createDefaultWalletGeneratorFactory } from '../../src/core/wallet/WalletGeneratorFactory.js';
import { WalletGenerationService } from '../../src/core/wallet/WalletGenerationService.js';
import { MASTER_PARITY_MNEMONIC } from '../fixtures/golden-mnemonic.js';

type ExpectedFile = {
  _mnemonics?: Record<string, string>;
  _mnemonics12?: Record<string, string>;
  [chain: string]: Record<string, string> | undefined;
};

const expected = JSON.parse(
  readFileSync(join(import.meta.dir, '../fixtures/expected-addresses.json'), 'utf8')
) as ExpectedFile;

const mnemonicsByChain = expected._mnemonics ?? {};
const mnemonicsByChain12 = expected._mnemonics12 ?? {};

const chainsDir = join(process.cwd(), 'src/chains');
const cases: { chain: string; formatKey: string }[] = [];

for (const filename of readdirSync(chainsDir)) {
  if (!filename.endsWith('.json')) continue;
  const chain = filename.replace(/\.json$/, '');
  const data = JSON.parse(readFileSync(join(chainsDir, filename), 'utf8')) as {
    flags?: string[];
    formats?: Record<string, { flags?: string[] }>;
  };
  if (data.formats) {
    for (const formatKey of Object.keys(data.formats)) {
      const flags = data.formats[formatKey]?.flags ?? data.flags ?? [];
      if (flags.includes('m')) {
        cases.push({ chain, formatKey });
      }
    }
  } else if (data.flags?.includes('m')) {
    cases.push({ chain, formatKey: 'default' });
  }
}

function assertExpectedSet(value: string | undefined, label: string): asserts value is string {
  if (!value || value.startsWith('TODO_SET_')) {
    throw new Error(`Missing fixture for ${label}`);
  }
}

describe('golden addresses (master parity)', () => {
  let service: WalletGenerationService;

  beforeAll(async () => {
    const chainService = new ChainConfigService();
    const factory = await createDefaultWalletGeneratorFactory();
    service = new WalletGenerationService(chainService, factory);
  });

  for (const { chain, formatKey } of cases) {
    const label = `${chain} ${formatKey}`;
    test(`matches master: ${label}`, async () => {
      const expectedAddress = expected[chain]?.[formatKey];
      assertExpectedSet(expectedAddress, label);
      const format = formatKey === 'default' ? undefined : formatKey;
      const mnemonic = mnemonicsByChain[chain] ?? MASTER_PARITY_MNEMONIC;
      assertExpectedSet(mnemonic, `${chain} mnemonic`);

      const result = await service.generateWallet({
        chainId: chain,
        ...(format && { format }),
        mnemonic,
        numberOfAddresses: 1,
      });

      expect(result.error).toBeUndefined();
      expect(result.addresses[0]?.address).toBe(expectedAddress);

      if (['BTC', 'DOGE', 'LTC'].includes(chain)) {
        expect(result.privateExtendedKey).toMatch(/^(xprv|zprv)/);
        expect(result.addresses[0]?.xpubKey).toBeUndefined();
      }
    });
  }

  test('TON W5 (12 words)', async () => {
    const mnemonic = mnemonicsByChain12.TON;
    const expectedAddress = expected['TON_12']?.['W5'];
    assertExpectedSet(expectedAddress, 'TON_12 W5');
    assertExpectedSet(mnemonic, 'TON 12-word mnemonic');

    const result = await service.generateWallet({
      chainId: 'TON',
      format: 'W5',
      mnemonic,
      numberOfAddresses: 1,
    });

    expect(result.error).toBeUndefined();
    expect(result.addresses[0]?.address).toBe(expectedAddress);
  });

  const supplementalAddresses = [
    { chainId: 'ADA', expectedKeys: ['default', 'byron', 'stakingKeyHash'] },
    { chainId: 'XRP', expectedKeys: ['default', 'xAddress'] },
    { chainId: 'TON', format: 'V4R2', expectedKeys: ['V4R2', 'V4R2_bounceable'] },
    { chainId: 'TON', format: 'V5R1', expectedKeys: ['V5R1', 'W5_bounceable'] },
    { chainId: 'TON', format: 'W5', expectedKeys: ['W5', 'W5_bounceable'] },
  ];

  for (const { chainId, format, expectedKeys } of supplementalAddresses) {
    test(`${format ? `${chainId} ${format}` : chainId} restores secondary address forms`, async () => {
      const result = await service.generateWallet({
        chainId,
        format,
        mnemonic: mnemonicsByChain[chainId] ?? MASTER_PARITY_MNEMONIC,
      });

      expect(result.error).toBeUndefined();
      expect(result.addresses.map(({ address }) => address)).toEqual(expectedKeys.map(key => {
        const address = expected[chainId]?.[key];
        assertExpectedSet(address, `${chainId} ${key}`);
        return address;
      }));
      for (const address of chainId === 'TON' ? result.addresses : result.addresses.slice(1)) {
        expect(address.privateKey).toBeUndefined();
        expect(address.publicKey).toBeUndefined();
      }
    });
  }

  test('BNB BEP2 preserves the legacy inclusive multi-address count', async () => {
    const result = await service.generateWallet({
      chainId: 'BNB',
      format: 'BEP2',
      mnemonic: MASTER_PARITY_MNEMONIC,
      numberOfAddresses: 2,
    });
    expect(result.error).toBeUndefined();
    expect(result.addresses.map(({ address }) => address)).toEqual(['BEP2', 'BEP2_1', 'BEP2_2'].map(key => {
      const address = expected['BNB']?.[key];
      assertExpectedSet(address, `BNB ${key}`);
      return address;
    }));
  });

  test('PLS derives the intended legacy indexed addresses with current bip32', async () => {
    const result = await service.generateWallet({
      chainId: 'PLS',
      mnemonic: MASTER_PARITY_MNEMONIC,
      numberOfAddresses: 2,
    });
    expect(result.error).toBeUndefined();
    expect(result.addresses.map(({ address }) => address)).toEqual(['indexed_0', 'indexed_1', 'indexed_2'].map(key => {
      const address = expected['PLS']?.[key];
      assertExpectedSet(address, `PLS ${key}`);
      return address;
    }));
  });
});
