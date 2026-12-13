import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { WalletWorkerManager } from '../../src/workers/WalletWorkerManager.js';
import { GOLDEN_MNEMONIC_12 } from '../fixtures/golden-mnemonic.js';

const fixture = { chainId: 'EVM', mnemonic: GOLDEN_MNEMONIC_12 };
const fixtureAddress = '0x9858EfFD232B4033E47d90003D41EC34EcaEda94';

describe('WalletWorkerManager', () => {
  let manager: WalletWorkerManager;

  beforeEach(async () => {
    manager = new WalletWorkerManager({ numWorkers: 2 });
    await manager.initialize();
  });

  afterEach(async () => {
    await manager.shutdown();
  });

  test('reports the pool size and rejects duplicated initialization', async () => {
    expect(manager.getStats()).toMatchObject({
      initialized: true,
      totalWorkers: 2,
      activeWorkers: 0,
      idleWorkers: 2,
    });
    await expect(manager.initialize()).rejects.toThrow('already initialized');
  });

  test('derives multiple addresses in a worker', async () => {
    const wallet = await manager.generateWallet({
      chainId: 'BTC',
      format: 'bech32',
      mnemonic: GOLDEN_MNEMONIC_12,
      numberOfAddresses: 3,
    });
    expect(wallet.error).toBeUndefined();
    expect(wallet.addresses.map(({ index }) => index)).toEqual([0, 1, 2]);
    expect(wallet.addresses.every(({ address }) => address.startsWith('bc1q'))).toBe(true);
    expect(new Set(wallet.addresses.map(({ address }) => address)).size).toBe(3);
  });

  test('preserves result order across concurrent requests', async () => {
    const options = ['EVM', 'BTC', 'EVM', 'BTC'].map(chainId => ({ ...fixture, chainId }));
    const results = await Promise.all(options.map(option => manager.generateWallet(option)));
    const addresses = results.map(result => result.addresses[0]?.address);
    expect(addresses[0]).toBe(fixtureAddress);
    expect(addresses[1]).toStartWith('bc1q');
    expect(addresses[2]).toBe(addresses[0]);
    expect(addresses[3]).toBe(addresses[1]);
    expect(manager.getStats()).toMatchObject({ tasksCompleted: 4, idleWorkers: 2, queuedTasks: 0 });
  });

  test('splits the attempt budget across both vanity workers', async () => {
    const result = await manager.generateWithConstraints({ ...fixture, prefix: '0000', maxAttempts: 4 });
    expect(result.found).toBe(false);
    expect(result.attempts).toBe(4);
    expect(manager.getStats()).toMatchObject({ tasksCompleted: 2, queuedTasks: 0 });
  });

  test('returns the matching address from the shared vanity search', async () => {
    const result = await manager.generateWithConstraints({
      ...fixture,
      prefix: '9858',
      suffix: 'da94',
      maxAttempts: 4,
    });
    expect(result.found).toBe(true);
    expect(result.wallet?.addresses.map(({ address }) => address)).toEqual([fixtureAddress]);
    expect(result.prefixMatches).toEqual([fixtureAddress]);
    expect(result.suffixMatches).toEqual([fixtureAddress]);
  });

  test('accepts a valid job after a generation error', async () => {
    const failed = await manager.generateWallet({ ...fixture, chainId: 'INVALID_CHAIN' });
    expect(failed.addresses).toEqual([]);
    expect(failed.error).toContain('INVALID_CHAIN');
    const next = await manager.generateWallet(fixture);
    expect(next.addresses[0]?.address).toBe(fixtureAddress);
  });

  test('rejects pending work at shutdown and clears the pool', async () => {
    const pending = Promise.allSettled(
      Array.from({ length: 4 }, () => manager.generateWallet(fixture)),
    );
    await manager.shutdown();
    expect((await pending).every(result => result.status === 'rejected')).toBe(true);
    expect(manager.getStats()).toMatchObject({ initialized: false, totalWorkers: 0, queuedTasks: 0 });
    await expect(manager.generateWallet(fixture)).rejects.toThrow('shutting down');
  });
});

test('replaces a worker that exits during a task and completes queued work', async () => {
  const workerScript = fileURLToPath(new URL('../helpers/worker-exit-fixture.ts', import.meta.url));
  const manager = new WalletWorkerManager({ numWorkers: 1, workerScript });
  try {
    await manager.initialize();
    const exited = once(manager, 'workerExit');
    const tasks = Promise.allSettled([
      manager.generateWallet({ ...fixture, chainId: 'EXIT_FIXTURE' }),
      manager.generateWallet(fixture),
    ]);
    expect(manager.getStats()).toMatchObject({ activeWorkers: 1, queuedTasks: 1 });

    expect(await exited).toEqual([{ workerId: 1, code: 17 }]);
    expect(await tasks).toMatchObject([
      { status: 'rejected', reason: { message: 'Wallet worker exited (status 17)' } },
      { status: 'fulfilled', value: { addresses: [{ address: fixtureAddress }] } },
    ]);
    expect(manager.getStats()).toMatchObject({ totalWorkers: 1, idleWorkers: 1, queuedTasks: 0 });
    const next = await manager.generateWallet(fixture);
    expect(next.addresses[0]?.address).toBe(fixtureAddress);
  } finally {
    await manager.shutdown();
  }
  expect(manager.getStats()).toMatchObject({ totalWorkers: 0, queuedTasks: 0 });
}, 30_000);
