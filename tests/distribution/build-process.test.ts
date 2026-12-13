import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { GOLDEN_MNEMONIC_12 } from '../fixtures/golden-mnemonic.js';

const root = resolve(import.meta.dir, '../..');
const { name, version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  name: string;
  version: string;
};

function run(command: string, args: string[], cwd: string): string {
  const child = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    timeout: 30_000,
    env: { ...process.env, FORCE_COLOR: '0' },
  });
  if (child.error) throw child.error;
  if (child.status !== 0 || child.stderr.includes('Failed to load')) {
    // Wallet stdout can contain secrets. Failure reporting only needs stderr.
    throw new Error(`${command} exited with ${child.status ?? child.signal}: ${child.stderr}`);
  }
  return child.stdout;
}

describe('Packed CLI and SDK', () => {
  let consumer: string;
  let installed: string;
  let packageFiles: string[];

  beforeAll(() => {
    consumer = mkdtempSync(join(tmpdir(), 'cw-distribution-'));
    installed = join(consumer, 'node_modules', name);
    const [artifact] = JSON.parse(
      run(process.platform === 'win32' ? 'npm.cmd' : 'npm', [
        'pack', '--ignore-scripts', '--json', '--pack-destination', consumer,
      ], root),
    ) as Array<{ filename: string; files: { path: string }[] }>;
    if (!artifact) throw new Error('npm pack did not create an artifact');
    packageFiles = artifact.files.map(file => file.path);
    mkdirSync(installed, { recursive: true });
    run('tar', ['-xf', join(consumer, artifact.filename), '--strip-components=1', '-C', installed], consumer);
    // Reuse the frozen development install so the routine test works offline.
    symlinkSync(join(root, 'node_modules'), join(installed, 'node_modules'), 'junction');
  });

  afterAll(() => {
    if (consumer) rmSync(consumer, { recursive: true, force: true });
  });

  test('contains the CLI, SDK types, workers, and chain data', () => {
    expect(packageFiles).toEqual(expect.arrayContaining([
      'dist/cli/index.js',
      'dist/sdk/index.js',
      'dist/sdk/index.d.ts',
      'dist/workers/wallet-worker.js',
      'dist/chains/BTC.json',
      'dist/chains/DCR.json',
    ]));
    expect(packageFiles.every(file => file.startsWith('dist/') ||
      ['package.json', 'README.md', 'LICENSE'].includes(file))).toBe(true);

    const cli = join(installed, 'dist/cli/index.js');
    expect(readFileSync(cli, 'utf8').startsWith('#!/usr/bin/env node')).toBe(true);
    if (process.platform !== 'win32') expect(statSync(cli).mode & 0o111).not.toBe(0);
  });

  test('runs the CLI and worker from outside the checkout', () => {
    const cli = join(installed, 'dist/cli/index.js');
    const command = (...args: string[]) => run('node', [cli, ...args], consumer);

    expect(command('--version').trim()).toBe(version);
    expect(command('--help')).toContain('--mnemonic');
    expect(command('--list')).toContain('DCR');
    expect(command('-c', 'BTC', '-m', GOLDEN_MNEMONIC_12, '-t', '2'))
      .toContain('bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu');
  }, 30_000);

  test.skipIf(process.platform === 'win32')(
    'terminates an active multi-worker vanity search without outputting a wallet',
    async () => {
      const cli = join(installed, 'dist/cli/index.js');
      const generator = pathToFileURL(join(installed, 'dist/core/wallet/generators/BitcoinWalletGenerator.js'));
      const probe = join(consumer, 'worker-attempt-probe.mjs');
      writeFileSync(probe, `
        import { syncBuiltinESMExports } from 'node:module';
        import os from 'node:os';
        import { isMainThread, threadId } from 'node:worker_threads';
        if (isMainThread) {
          // The CLI reserves one logical CPU. Enable two real workers on smaller runners.
          const reported = os.cpus();
          if (reported.length < 3) {
            const cpu = reported[0] ?? { model: 'test', speed: 0, times: { user: 0, nice: 0, sys: 0, idle: 0, irq: 0 } };
            os.cpus = () => Array(3).fill(cpu);
            syncBuiltinESMExports();
          }
        } else {
          const { BitcoinWalletGenerator } = await import(${JSON.stringify(generator.href)});
          const generate = BitcoinWalletGenerator.prototype.generateWallet;
          let reported = false;
          BitcoinWalletGenerator.prototype.generateWallet = async function (options) {
            const wallet = await generate.call(this, { ...options, mnemonic: ${JSON.stringify(GOLDEN_MNEMONIC_12)} });
            if (!reported && wallet.addresses.length > 0 && !wallet.error) {
              reported = true;
              console.log('wallet-worker-attempt:' + threadId);
            }
            return wallet;
          };
        }
      `);

      // Each real attempt derives the public fixture, whose address cannot match this prefix.
      const filename = 'signal-interrupted';
      const child = spawn('node', [
        '--import', pathToFileURL(probe).href,
        cli, '-c', 'BTC', '-p', '1111111111', '-t', '2', '--csv', filename,
      ], {
        cwd: consumer,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, FORCE_COLOR: '0' },
      });
      const exit = once(child, 'close');
      const attemptedWorkers = new Set<string>();
      let stdout = '';
      let signaled = false;
      child.stderr.resume();
      child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
        stdout += chunk;
        for (const [, id] of stdout.matchAll(/wallet-worker-attempt:(\d+)\r?\n/g)) {
          if (id !== undefined) attemptedWorkers.add(id);
        }
        if (!signaled && attemptedWorkers.size === 2) signaled = child.kill('SIGTERM');
      });
      const timeout = setTimeout(() => child.kill('SIGKILL'), 20_000);

      try {
        expect(await exit).toEqual([null, 'SIGTERM']);
        expect(attemptedWorkers.size).toBe(2);
        expect(signaled).toBe(true);
        expect(stdout).not.toMatch(/[📄👛🔑]/u);
        expect(existsSync(join(consumer, `${filename}.csv`))).toBe(false);
      } finally {
        clearTimeout(timeout);
      }
    },
    30_000,
  );

  test('resolves the public SDK export and derives the same wallet', () => {
    const address = run('node', ['--input-type=module', '-e', `
      import { CryptoWalletSDK, ChainConfigSDK, SDK_VERSION } from ${JSON.stringify(name)};
      import assert from 'node:assert/strict';
      const sdk = new CryptoWalletSDK();
      const result = await sdk.initialize();
      assert.equal(SDK_VERSION, ${JSON.stringify(version)});
      assert.equal(result.success, true);
      const chains = new ChainConfigSDK();
      assert.equal(await chains.initialize(), true);
      assert.equal(await chains.validateChainSupport('DCR'), true);
      const wallet = await sdk.generateWallet({ chain: 'BTC', mnemonic: ${JSON.stringify(GOLDEN_MNEMONIC_12)} });
      assert.equal(wallet.success, true);
      assert.equal(wallet.data.addresses[0].address, 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu');
    `], consumer);
    expect(address).toBe('');
  });

  test('starts and shuts down an SDK worker pool in a Node consumer', () => {
    const script = 'sdk-worker-consumer.mjs';
    copyFileSync(join(import.meta.dir, script), join(consumer, script));
    expect(run('node', [script, name, version, GOLDEN_MNEMONIC_12], consumer)).toBe('');
  }, 30_000);

  test('resolves the SDK declarations for a TypeScript consumer', () => {
    const example = join(consumer, 'example.mts');
    writeFileSync(example, `
      import { CryptoWalletSDK, type SDKWalletOptions, type WalletResult } from ${JSON.stringify(name)};
      const options: SDKWalletOptions = { chain: 'BTC' };
      const sdk = new CryptoWalletSDK();
      const wallet: WalletResult | undefined = (await sdk.generateWallet(options)).data;
      export const address: string | undefined = wallet?.addresses[0]?.address;
    `);
    const compiler = join(root, 'node_modules/@typescript/native/bin/tsc');
    expect(run('node', [compiler, '--noEmit', '--strict', '--skipLibCheck', '--module', 'NodeNext', example], consumer))
      .toBe('');
  });
});
