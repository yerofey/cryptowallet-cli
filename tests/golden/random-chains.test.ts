/**
 * Smoke tests for chains that use random key generation (no mnemonic golden vectors).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ChainConfigService } from '../../src/core/chain/ChainConfigService.js';
import { createDefaultWalletGeneratorFactory } from '../../src/core/wallet/WalletGeneratorFactory.js';
import { WalletGenerationService } from '../../src/core/wallet/WalletGenerationService.js';

const RANDOM_CHAINS = [
  'BCH', 'BLK', 'BTG', 'DASH', 'DCR', 'DGB', 'MONA', 'NBT', 'NMC',
  'PPC', 'QTUM', 'RDD', 'VIA', 'VTC', 'XTZ', 'ZEC',
] as const;

describe('random wallet chains (master parity, no mnemonic golden)', () => {
  let service: WalletGenerationService;

  beforeAll(async () => {
    const chainService = new ChainConfigService();
    const factory = await createDefaultWalletGeneratorFactory();
    service = new WalletGenerationService(chainService, factory);
  });

  for (const chainId of RANDOM_CHAINS) {
    test(`${chainId} generates address matching chain prefix`, async () => {
      const config = JSON.parse(
        readFileSync(join(process.cwd(), `src/chains/${chainId}.json`), 'utf8')
      ) as { startsWith: string };

      const result = await service.generateWallet({
        chainId,
        numberOfAddresses: 1,
      });

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(1);

      const address = result.addresses[0]?.address ?? '';
      const prefixes = config.startsWith.split('|');
      expect(prefixes.some(prefix => address.length > prefix.length && address.startsWith(prefix))).toBe(true);
      const keyPattern = chainId === 'XTZ' ? /^edsk[1-9A-HJ-NP-Za-km-z]+$/ : /^[1-9A-HJ-NP-Za-km-z]{50,60}$/;
      expect(result.addresses[0]?.privateKey).toMatch(keyPattern);
    });

    test(`${chainId} rejects custom mnemonic`, async () => {
      const result = await service.generateWallet({
        chainId,
        mnemonic:
          'radio bright pizza pluck family crawl palm flame forget focus stock stadium',
        numberOfAddresses: 1,
      });

      expect(result.error).toMatch(/does not support custom mnemonic/i);
      expect(result.addresses).toHaveLength(0);
    });
  }
});
