import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';

const [name, version, mnemonic, ...options] = process.argv.slice(2);
const addresses = [
  'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu',
  'bc1qnjg0jd8228aq7egyzacy8cys3knf9xvrerkf9g',
];

if (options.includes('--networkless')) {
  const interfaces = Object.values(networkInterfaces()).flat().filter(Boolean);
  assert(interfaces.length > 0 && interfaces.every(address => address.internal),
    'The offline check requires a network namespace with only loopback');
}

if (options.includes('--cli')) {
  const cli = fileURLToPath(import.meta.resolve(`${name}/cli`));
  const result = spawnSync(process.execPath, [
    '--disable-warning=DEP0040', cli, '--recover', '-c', 'BTC', '-f', 'bech32', '-t', '1',
  ], { input: `${mnemonic}\n`, encoding: 'utf8', timeout: 10_000 });
  if (result.error) throw result.error;
  assert(result.status === 0 && result.stdout.includes(addresses[0]), 'CLI recovery did not return the expected address');
  assert(!result.stderr.includes('Failed to load'), 'A wallet generator failed to load during CLI recovery');
}

const { CryptoWalletSDK, SDK_VERSION } = await import(name);
assert.equal(SDK_VERSION, version);
const sdk = new CryptoWalletSDK({ defaultThreads: 2 });
try {
  const initialized = await sdk.initialize();
  assert.equal(initialized.success, true, initialized.error);
  const result = await sdk.generateWallet({ chain: 'BTC', format: 'bech32', mnemonic, count: 2 });
  assert.equal(result.success, true, result.error);
  assert.deepEqual(result.data.addresses.map(({ index, address }) => [index, address]),
    addresses.map((address, index) => [index, address]));
  const running = sdk.getWorkerStats();
  assert.equal(running?.initialized, true);
  assert.equal(running?.totalWorkers, 2);
  assert.equal(running?.idleWorkers, 2);
  assert.equal(running?.tasksCompleted, 1);
} finally {
  await sdk.shutdown();
}
const stopped = sdk.getWorkerStats();
assert.equal(stopped?.initialized, false);
assert.equal(stopped?.totalWorkers, 0);
assert.equal(stopped?.queuedTasks, 0);
