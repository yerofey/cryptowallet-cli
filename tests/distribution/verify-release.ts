import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { ChainConfig } from '../../src/types/chain.js';
import fixtures from '../fixtures/expected-addresses.json';
import {
  GOLDEN_MNEMONIC_12,
  GOLDEN_MNEMONIC_24,
  MASTER_PARITY_MNEMONIC,
} from '../fixtures/golden-mnemonic.js';

const root = resolve(import.meta.dir, '../..');
const project = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { name: string; version: string };
const LEGACY_VERSION = '1.44.0';
const BTC_FIXTURE_ADDRESS = 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu';
const NODE_IMAGE = 'node:22.12.0-bookworm-slim@sha256:35531c52ce27b6575d69755c73e65d4468dba93a25644eed56dc12879cae9213';
const [tarball, ...options] = process.argv.slice(2);
const npmEntry = process.env.npm_execpath;
const networkless = options.includes('--networkless');
if (!tarball || options.some(option => !['--smoke', '--networkless'].includes(option)) || !npmEntry?.endsWith('.js')) {
  throw new Error('Usage: npm run verify-release -- <npm-tarball> [--smoke] [--networkless]');
}
if (networkless && process.platform !== 'linux') {
  throw new Error('--networkless requires a Linux host with Docker');
}

function runNode(args: string[], cwd: string, label: string, color = '0') {
  // Compare CLI output without Node's own version-dependent punycode warning.
  const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: 'test', FORCE_COLOR: color };
  delete env.NO_COLOR;
  const child = spawnSync('node', ['--disable-warning=DEP0040', ...args], {
    cwd, env, encoding: 'utf8', timeout: 30_000,
  });
  if (child.error) throw new Error(`${label}: ${child.error.message}`);
  assert(child.status === 0, `${label} exited with ${child.status ?? child.signal}`);
  return child;
}

function install(scratch: string, spec: string, version: string, ignoreScripts = false): string {
  mkdirSync(scratch);
  const installResult = spawnSync('node', [
    npmEntry!, 'install', '--no-audit', '--no-fund', '--no-save',
    ...(ignoreScripts ? ['--ignore-scripts'] : []),
    spec,
  ], { cwd: scratch, stdio: 'inherit', timeout: 180_000 });
  if (installResult.error) throw installResult.error;
  assert(installResult.status === 0, `npm install failed for version ${version}`);
  const packageRoot = join(scratch, 'node_modules', project.name);
  const pkg = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8')) as {
    bin: Record<string, string>;
    version: string;
  };
  assert.equal(pkg.version, version);
  const launcher = runNode([npmEntry!, 'exec', '--offline', '--', 'cw', '--version'], scratch, 'Installed cw launcher');
  assert.equal(launcher.stdout.trim(), version);
  return resolve(packageRoot, pkg.bin.cw);
}

function checkInstalledConsumer(cwd: string): void {
  const script = 'sdk-worker-consumer.mjs';
  copyFileSync(join(import.meta.dir, script), join(cwd, script));
  const args = [script, project.name, project.version, GOLDEN_MNEMONIC_12, '--cli'];
  if (networkless) {
    const child = spawnSync('docker', [
      'run', '--rm', '--network', 'none',
      '--mount', `type=bind,source=${cwd},target=/consumer,readonly`,
      '--workdir', '/consumer', '--env', 'NODE_ENV=test', '--env', 'FORCE_COLOR=0',
      NODE_IMAGE, 'node', '--disable-warning=DEP0040', ...args, '--networkless',
    ], { stdio: 'inherit', timeout: 180_000 });
    if (child.error) throw child.error;
    assert(child.status === 0, `Offline CLI and SDK verification exited with ${child.status ?? child.signal}`);
    console.log('Packaged CLI recovery and SDK worker derivation passed with no external network');
  } else {
    runNode(args, cwd, 'Installed CLI recovery and SDK worker derivation');
    console.log('Packaged CLI recovery and SDK worker derivation passed');
  }
}

function checkCsv(cli: string, cwd: string): void {
  const args = [cli, '-c', 'BTC', '-m', GOLDEN_MNEMONIC_12, '-t', '1'];
  const verifyExport = (name: string, options: string[]) => {
    const result = runNode([...args, ...options], cwd, `CSV export to ${name}`);
    assert(!result.stderr.includes('Failed to load'), `A wallet generator failed to load during ${name} export`);
    assert(result.stdout.includes(`The output successfully saved into "./${name}" file`), `Missing save confirmation for ${name}`);
    const path = join(cwd, name);
    if (process.platform !== 'win32') {
      assert.equal(statSync(path).mode & 0o777, 0o600, `Incorrect mode for ${name}`);
    }
    const csv = readFileSync(path);
    const [header, row, end, ...extra] = csv.toString('utf8').split('\n');
    const [index, address, key, ...columns] = (row ?? '').split(',');
    assert(header === 'index,address,privateKey' && index === '0' && address === BTC_FIXTURE_ADDRESS &&
      key && columns.length === 0 && end === '' && extra.length === 0, `Incorrect CSV contents for ${name}`);
    return csv;
  };

  const oldUmask = process.platform === 'win32' ? undefined : process.umask(0);
  try {
    const created = verifyExport('cw-output.csv', ['--csv']);
    const destination = join(cwd, 'cross.csv');
    writeFileSync(destination, 'previous contents');
    if (process.platform !== 'win32') {
      chmodSync(destination, 0o644);
    }
    const replaced = verifyExport('cross.csv', ['--csv', 'cross.vector.csv']);
    assert(created.equals(replaced), 'CSV overwrite changed the exported bytes');
    assert.deepEqual(readdirSync(cwd).sort(), ['cross.csv', 'cw-output.csv']);
  } finally {
    if (oldUmask !== undefined) process.umask(oldUmask);
  }
}

function checkParity(legacy: string, candidate: string, cwd: string): void {
  const mnemonics: Record<string, string> = fixtures._mnemonics;
  const expected: Record<string, Record<string, string>> = fixtures;
  const cases: { label: string; args: string[]; color: string; address?: string }[] = [];
  const add = (label: string, chain: string, mnemonic: string, args: string[] = [], color = '0', address?: string) => {
    cases.push({ label, args: ['-c', chain, '-m', mnemonic, '-t', '1', ...args], color, address });
  };

  const chains = join(root, 'src/chains');
  for (const file of readdirSync(chains).sort()) {
    if (!file.endsWith('.json')) continue;
    const chain = file.slice(0, -5);
    const config = JSON.parse(readFileSync(join(chains, file), 'utf8')) as ChainConfig;
    for (const [format, entry] of Object.entries(config.formats ?? { default: config })) {
      if (!(entry.flags ?? config.flags ?? []).includes('m')) continue;
      const address = expected[chain]?.[format];
      assert(address, `Missing wallet fixture for ${chain} ${format}`);
      add(`${chain} ${format}`, chain, mnemonics[chain] ?? MASTER_PARITY_MNEMONIC,
        format === 'default' ? [] : ['-f', format], '0', address);
    }
  }

  for (const chain of ['SUI', 'XLM', 'LTC', 'DOGE']) {
    for (const [length, mnemonic] of [[12, GOLDEN_MNEMONIC_12], [24, GOLDEN_MNEMONIC_24]] as const) {
      add(`${chain} ${length} words`, chain, mnemonic);
      add(`${chain} ${length} words with geek and ANSI QR output`, chain, mnemonic, ['-g', '-q'], '1');
    }
  }
  add('BNB BEP2 indexed ANSI QR output', 'BNB', GOLDEN_MNEMONIC_12, ['-n', '2', '-f', 'BEP2', '-g', '-q'], '1');
  // Public BIP39 vector for 16 bytes of 0x5f, with the Unicode modifier letter small q.
  const unicode = 'gap wife style salt vote quick latin typical gap wife style salon'.replace('q', '\u{107a5}');
  add('EVM legacy Unicode normalization', 'EVM', unicode, [], '0', '0xd55Ce6d9Fd6E36cDBD77964Cad66D4F579dA3506');

  for (const { label, args, color, address } of cases) {
    const reference = runNode([legacy, ...args], cwd, `Legacy ${label}`, color);
    const actual = runNode([candidate, ...args], cwd, `Candidate ${label}`, color);
    assert(reference.stdout.includes(address ?? '👛  '), `Legacy ${label} did not recover the expected wallet`);
    assert(!actual.stderr.includes('Failed to load'), `A wallet generator failed to load during ${label}`);
    assert(actual.stdout === reference.stdout, `${label} stdout differs from cw ${LEGACY_VERSION}`);
    assert(actual.stderr === reference.stderr, `${label} stderr differs from cw ${LEGACY_VERSION}`);
  }
  console.log(`${cases.length} packaged wallet outputs match cw ${LEGACY_VERSION}`);
}

const scratch = mkdtempSync(join(tmpdir(), 'cw-release-'));
try {
  const consumer = join(scratch, 'candidate');
  const candidate = install(consumer, resolve(tarball), project.version);
  checkInstalledConsumer(consumer);
  const cwd = join(scratch, 'invocation');
  mkdirSync(cwd);
  checkCsv(candidate, cwd);
  console.log(`Packaged BTC recovery and CSV creation/overwrite passed on ${process.platform}`);
  if (!options.includes('--smoke')) {
    const legacy = install(join(scratch, 'legacy'), `${project.name}@${LEGACY_VERSION}`, LEGACY_VERSION, true);
    checkParity(legacy, candidate, cwd);
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
