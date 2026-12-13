import { performance } from 'node:perf_hooks';
import { ChainConfigService } from '../../src/core/chain/ChainConfigService.js';
import { WalletGenerationService } from '../../src/core/wallet/WalletGenerationService.js';
import { createDefaultWalletGeneratorFactory } from '../../src/core/wallet/WalletGeneratorFactory.js';
import { WalletWorkerManager } from '../../src/workers/WalletWorkerManager.js';
import type { WalletResult } from '../../src/types/wallet.js';
import { GOLDEN_MNEMONIC_12 } from '../fixtures/golden-mnemonic.js';

const options = { chainId: 'EVM', mnemonic: GOLDEN_MNEMONIC_12 };
const count = 12;

describe('Multi-threaded wallet throughput', () => {
  test('completes a queued workload with the same result as sequential generation', async () => {
    const chains = new ChainConfigService();
    const factory = await createDefaultWalletGeneratorFactory();
    const service = new WalletGenerationService(chains, factory);
    const pool = new WalletWorkerManager({ numWorkers: 2 });
    await pool.initialize();

    try {
      const startSequential = performance.now();
      const sequential: WalletResult[] = [];
      for (let i = 0; i < count; i++) sequential.push(await service.generateWallet(options));
      const sequentialMs = performance.now() - startSequential;

      const startPool = performance.now();
      const pooled = await Promise.all(Array.from({ length: count }, () => pool.generateWallet(options)));
      const pooledMs = performance.now() - startPool;

      const addresses = sequential.map(wallet => wallet.addresses[0]?.address);
      expect(addresses.every(address => typeof address === 'string')).toBe(true);
      expect(pooled.map(wallet => wallet.addresses[0]?.address)).toEqual(addresses);
      expect(pool.getStats()).toMatchObject({ tasksCompleted: count, queuedTasks: 0 });
      console.log(`${count} wallet derivations: sequential ${sequentialMs.toFixed(1)}ms, pooled ${pooledMs.toFixed(1)}ms`);
    } finally {
      await pool.shutdown();
    }
  }, 30_000);
});
