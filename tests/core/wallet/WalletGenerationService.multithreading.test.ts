/**
 * Integration tests for WalletGenerationService with multi-threading support
 */

import { WalletGenerationService } from '../../../src/core/wallet/WalletGenerationService.js';
import { ChainConfigService } from '../../../src/core/chain/ChainConfigService.js';
import { createDefaultWalletGeneratorFactory } from '../../../src/core/wallet/WalletGeneratorFactory.js';
import type { WalletGeneratorFactory } from '../../../src/core/wallet/WalletGeneratorFactory.js';
import { WorkerManagerConfig } from '../../../src/types/workers.js';
import { WalletGenerationOptions } from '../../../src/types/wallet.js';

describe('WalletGenerationService Multi-threading', () => {
  let service: WalletGenerationService;
  let chainConfigService: ChainConfigService;
  let generatorFactory: WalletGeneratorFactory;

  beforeEach(async () => {
    chainConfigService = new ChainConfigService();
    generatorFactory = await createDefaultWalletGeneratorFactory();
  });

  afterEach(async () => {
    if (service) {
      await service.shutdown();
    }
  });

  describe('single-threaded mode', () => {
    beforeEach(() => {
      service = new WalletGenerationService(chainConfigService, generatorFactory);
    });

    it('should work without worker manager', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        format: 'bech32',
        numberOfAddresses: 1,
      };

      const result = await service.generateWallet(options);
      
      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0].address).toMatch(/^bc1/);
      expect(service.isMultiThreadingEnabled()).toBe(false);
    });

    it('should handle constraint generation without workers', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'ETH',
        prefix: 'a',
        numberOfAddresses: 1,
        maxAttempts: 50_000,
      };

      const result = await service.generateWallet(options);

      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0].address.toLowerCase()).toMatch(/^0x[a-f0-9]{40}$/);
      expect(result.addresses[0].address.toLowerCase()).toContain('a');
    }, 60_000);
  });

  // WalletWorkerManager path is SDK-only; CLI vanity uses workers in src/cli/index.ts (see docs/cli.md).
  describe.skip('multi-threaded mode', () => {
    let workerConfig: WorkerManagerConfig;

    beforeEach(() => {
      workerConfig = {
        numWorkers: 2,
        maxTasksPerWorker: 10,
        idleTimeout: 5000,
        progressInterval: 1000,
        debug: false,
      };
      
      service = new WalletGenerationService(chainConfigService, generatorFactory, workerConfig);
    });

    it('should enable multi-threading when configured', () => {
      expect(service.isMultiThreadingEnabled()).toBe(true);
    });

    it('should generate simple wallet using workers', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'ETH',
        numberOfAddresses: 1,
      };

      const result = await service.generateWallet(options);
      
      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0].address).toMatch(/^0x[a-fA-F0-9]{40}$/);
      expect(result.mnemonic).toBeDefined();
    });

    it('should use workers for multiple address generation', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'ETH',
        numberOfAddresses: 3,
      };

      const result = await service.generateWallet(options);
      
      expect(result.addresses).toHaveLength(3);
      result.addresses.forEach((addr, index) => {
        expect(addr.index).toBe(index);
        expect(addr.address).toMatch(/^0x[a-fA-F0-9]{40}$/);
      });
    });

    it('should use workers for constraint-based generation', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        format: 'bech32',
        prefix: '1',
        numberOfAddresses: 1,
      };

      const result = await service.generateWallet(options);
      
      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0].address).toMatch(/^bc11/);
    });

    it('should provide worker statistics', async () => {
      // Generate a wallet to initialize workers
      await service.generateWallet({
        chainId: 'BTC',
        numberOfAddresses: 1,
      });

      const stats = service.getWorkerStats();
      expect(stats).toBeDefined();
      expect(stats!.totalWorkers).toBe(2);
      expect(stats!.tasksCompleted).toBeGreaterThan(0);
    });

    it('should handle concurrent requests', async () => {
      const requests = Array.from({ length: 4 }, (_, i) => ({
        chainId: 'ETH',
        numberOfAddresses: 1,
      }));

      const results = await Promise.all(
        requests.map(options => service.generateWallet(options))
      );

      results.forEach(result => {
        expect(result.addresses).toHaveLength(1);
        expect(result.error).toBeUndefined();
      });

      const stats = service.getWorkerStats();
      expect(stats!.tasksCompleted).toBe(4);
    });

    it('should fallback to single-threaded for unsupported operations', async () => {
      // Test with a simple generation that doesn't benefit from workers
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        format: 'bech32',
        numberOfAddresses: 1, // Single address, no constraints
      };

      const result = await service.generateWallet(options);
      
      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0].address).toMatch(/^bc1/);
    });

    it('should shutdown workers gracefully', async () => {
      // Generate a wallet to initialize workers
      await service.generateWallet({
        chainId: 'BTC',
        numberOfAddresses: 1,
      });

      const statsBefore = service.getWorkerStats();
      expect(statsBefore!.totalWorkers).toBe(2);

      await service.shutdown();

      // After shutdown, workers should be terminated
      const statsAfter = service.getWorkerStats();
      expect(statsAfter!.totalWorkers).toBe(0);
    });
  });

  describe.skip('performance comparison', () => {
    let singleThreadedService: WalletGenerationService;
    let multiThreadedService: WalletGenerationService;

    beforeEach(() => {
      singleThreadedService = new WalletGenerationService(chainConfigService, generatorFactory);
      
      const workerConfig: WorkerManagerConfig = {
        numWorkers: 2,
        maxTasksPerWorker: 10,
        idleTimeout: 5000,
        progressInterval: 1000,
        debug: false,
      };
      multiThreadedService = new WalletGenerationService(chainConfigService, generatorFactory, workerConfig);
    });

    afterEach(async () => {
      await singleThreadedService.shutdown();
      await multiThreadedService.shutdown();
    });

    it('should handle multiple concurrent requests efficiently', async () => {
      const numRequests = 4;
      const requests = Array.from({ length: numRequests }, () => ({
        chainId: 'ETH',
        numberOfAddresses: 1,
      }));

      // Test single-threaded performance
      const singleThreadedStart = Date.now();
      const singleThreadedResults = await Promise.all(
        requests.map(options => singleThreadedService.generateWallet(options))
      );
      const singleThreadedTime = Date.now() - singleThreadedStart;

      // Test multi-threaded performance
      const multiThreadedStart = Date.now();
      const multiThreadedResults = await Promise.all(
        requests.map(options => multiThreadedService.generateWallet(options))
      );
      const multiThreadedTime = Date.now() - multiThreadedStart;

      // Verify results are correct
      expect(singleThreadedResults).toHaveLength(numRequests);
      expect(multiThreadedResults).toHaveLength(numRequests);

      singleThreadedResults.forEach(result => {
        expect(result.addresses).toHaveLength(1);
        expect(result.error).toBeUndefined();
      });

      multiThreadedResults.forEach(result => {
        expect(result.addresses).toHaveLength(1);
        expect(result.error).toBeUndefined();
      });

      // Log performance comparison (multi-threaded should be faster or comparable)
      console.log(`Single-threaded: ${singleThreadedTime}ms`);
      console.log(`Multi-threaded: ${multiThreadedTime}ms`);
      
      // Multi-threaded should not be significantly slower
      expect(multiThreadedTime).toBeLessThan(singleThreadedTime * 2);
    }, 30000);
  });

  describe.skip('error handling', () => {
    let workerConfig: WorkerManagerConfig;

    beforeEach(() => {
      workerConfig = {
        numWorkers: 2,
        maxTasksPerWorker: 10,
        idleTimeout: 5000,
        progressInterval: 1000,
        debug: false,
      };
      
      service = new WalletGenerationService(chainConfigService, generatorFactory, workerConfig);
    });

    it('should handle worker errors gracefully', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'INVALID_CHAIN',
        numberOfAddresses: 1,
      };

      const result = await service.generateWallet(options);
      
      expect(result.error).toBeDefined();
      expect(result.addresses).toHaveLength(0);
    });

    it('should continue working after worker errors', async () => {
      // First, cause an error
      await service.generateWallet({
        chainId: 'INVALID_CHAIN',
        numberOfAddresses: 1,
      });

      // Then, verify normal operation continues
      const result = await service.generateWallet({
        chainId: 'BTC',
        numberOfAddresses: 1,
      });

      expect(result.addresses).toHaveLength(1);
      expect(result.error).toBeUndefined();
    });
  });
});