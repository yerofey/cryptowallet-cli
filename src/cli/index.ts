#!/usr/bin/env node

import { config } from 'dotenv';
import { cpus } from 'node:os';
import { URL } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import chalk from 'chalk';

import { parseCliOptions } from './options.js';
import { normalizeParsedOptions } from './parseCliOptions.js';
import type { CliOptions, ParsedCliOptions } from '../types/cli.js';
import type { ChainConfig } from '../types/chain.js';
import type { WalletGenerationOptions, WalletResult } from '../types/wallet.js';
import { DonateCommand, ListChainsCommand, MnemonicCommand } from './commands/index.js';
import { displayGeneratedWallet } from './commands/GenerateWalletCommand.js';
import { ChainConfigService } from '../core/chain/ChainConfigService.js';
import { WalletGenerationService } from '../core/wallet/WalletGenerationService.js';
import { OutputServiceImpl } from '../core/services/OutputService.js';
import { validateConstraintCharacters } from '../utils/validation.js';
import { PACKAGE_VERSION } from '../version.js';

config({ quiet: true });

async function createWalletService(chainService = new ChainConfigService()): Promise<WalletGenerationService> {
  const { createDefaultWalletGeneratorFactory } = await import('../core/wallet/WalletGeneratorFactory.js');
  const factory = await createDefaultWalletGeneratorFactory();
  return new WalletGenerationService(chainService, factory);
}

function isMnemonicOnly(mnemonic: CliOptions['mnemonic']): boolean {
  return mnemonic === true || (typeof mnemonic === 'string' && mnemonic.trim().split(/\s+/).length === 1);
}

function legacyError(message: string): void {
  console.log(chalk.red(`⛔️  Error: ${message}`));
}

async function readRecoveryMnemonic(): Promise<string> {
  if (process.stdin.isTTY) {
    throw new Error('--recover requires a mnemonic piped or redirected to standard input');
  }

  const maxInputLength = 4096;
  let input = '';
  try {
    for await (const chunk of process.stdin.setEncoding('utf8')) {
      input += chunk;
      if (input.length > maxInputLength) break;
    }
  } catch {
    throw new Error('could not read the recovery mnemonic from standard input');
  }

  const mnemonic = input.trim().replace(/\s+/g, ' ');
  if (input.length > maxInputLength || !mnemonic.includes(' ')) {
    throw new Error('supply one complete recovery mnemonic on standard input');
  }
  return mnemonic;
}

function resolveThreadCount(requestedThreads: number | undefined, totalThreads: number): number {
  const availableThreads = Math.max(1, totalThreads - 1);
  const defaultThreads = Math.max(1, Math.floor(totalThreads / 2));
  if (requestedThreads === undefined || !Number.isFinite(requestedThreads) || requestedThreads > availableThreads) {
    return defaultThreads;
  }
  return requestedThreads <= 0 ? availableThreads : requestedThreads;
}

function reportVanitySearch(options: WalletGenerationOptions, flags: string[]): void {
  const { prefix, suffix, numberOfAddresses } = options;
  if (!prefix && !suffix) return;

  if (flags.includes('n') && numberOfAddresses === 1) {
    console.log(chalk.yellow(
      '💡  You can speed up the process significantly by generating multiple addresses for each wallet. Example: cw -n 10',
    ));
  }

  const description = prefix && suffix
    ? `"${prefix}" prefix and "${suffix}" suffix, this for sure will take a while...`
    : `${prefix ? `"${prefix}" prefix` : `"${suffix}" suffix`}, this might take a while...`;
  console.log(chalk.gray(`⏳  Generating wallet with ${description}`));
}

async function generateInWorkers(options: WalletGenerationOptions, threads: number): Promise<WalletResult> {
  const workers: Worker[] = [];
  try {
    const results = Array.from({ length: threads }, () => new Promise<WalletResult>((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: options });
      workers.push(worker);
      worker.once('message', (result: WalletResult) => {
        if (result.error) reject(new Error(result.error));
        else resolve(result);
      });
      worker.once('error', reject);
      worker.once('exit', (code) => reject(new Error(`Wallet worker exited before returning a result (status ${code})`)));
    }));
    return await Promise.any(results);
  } catch (error) {
    const cause = error instanceof AggregateError ? error.errors[0] as unknown : error;
    return { addresses: [], error: cause instanceof Error ? cause.message : 'Wallet generation failed' };
  } finally {
    await Promise.allSettled(workers.map((worker) => worker.terminate()));
  }
}

async function runWallet(
  rawOptions: CliOptions,
  options: ParsedCliOptions,
  chainService: ChainConfigService,
  baseConfig: ChainConfig,
): Promise<number> {
  const formatKeys = Object.keys(baseConfig.formats ?? {});
  const formatKey = formatKeys.find((format) => format.toLowerCase() === options.format.toLowerCase());
  if (rawOptions.recover && rawOptions.format !== undefined && !formatKey) {
    legacyError(formatKeys.length
      ? `invalid recovery format for ${options.chain}. Available formats: ${formatKeys.join(', ')}`
      : `${options.chain} does not have selectable wallet formats`);
    return 1;
  }
  // Keep the legacy default fallback for normal generation and -m.
  options.format = formatKey ?? baseConfig.defaultFormat ?? formatKeys[0] ?? '';
  const chainConfig = chainService.resolveChainFormat(baseConfig, options.format);
  const flags = chainConfig.flags ?? [];
  if (rawOptions.recover) {
    if (!flags.includes('m')) {
      legacyError(`${options.chain} does not support mnemonic recovery for the selected format`);
      return 1;
    }
    options.mnemonic = await readRecoveryMnemonic();
  }
  const prefix = flags.includes('p') ? options.prefix : '';
  const suffix = flags.includes('s') ? options.suffix : '';
  const mnemonic = flags.includes('m') ? options.mnemonic : '';
  const numberOfAddresses = flags.includes('n') ? options.number : 1;

  const generationOptions: WalletGenerationOptions = {
    chainId: options.chain,
    ...(options.format && { format: options.format }),
    ...(mnemonic && { mnemonic }),
    numberOfAddresses,
    ...(prefix && { prefix }),
    ...(suffix && { suffix }),
    prefixIsCaseSensitive: options.prefixIsCaseSensitive,
    suffixIsCaseSensitive: options.suffixIsCaseSensitive,
  };

  const totalThreads = Math.max(1, cpus().length);
  const threads = resolveThreadCount(rawOptions.threads, totalThreads);
  const output = new OutputServiceImpl();
  await output.initialize();
  try {
    output.displayThreadInfo(threads, totalThreads);
    if (!Number.isSafeInteger(options.number) || options.number < 1) {
      legacyError('number of addresses must be a positive integer');
      return 1;
    }

    const { invalidChars } = validateConstraintCharacters(prefix + suffix, chainConfig);
    if (invalidChars.length > 0) {
      const characters = invalidChars.map((character) => JSON.stringify(character)).join(', ');
      legacyError(`prefix or suffix contains non-supported characters (${characters})!`);
      return 1;
    }
    reportVanitySearch(generationOptions, flags);

    const result = threads > 1
      ? await generateInWorkers(generationOptions, threads)
      : await (await createWalletService(chainService)).generateWallet(generationOptions);
    if (rawOptions.recover && (result.error || result.addresses.length === 0)) {
      legacyError(result.error === 'Invalid mnemonic phrase'
        ? 'mnemonic is not valid for the selected chain'
        : 'wallet recovery failed for the selected chain and format');
      return 1;
    }
    if (result.error) {
      if (mnemonic && /mnemonic/i.test(result.error)) {
        legacyError('mnemonic is not valid');
        return prefix || suffix ? 1 : 0;
      }
      legacyError(result.error);
      return 1;
    }

    return (await displayGeneratedWallet(output, result, chainConfig, options)) ? 0 : 1;
  } finally {
    await output.cleanup();
  }
}

async function runCli(): Promise<number> {
  const rawOptions = parseCliOptions();
  if (rawOptions.recover) {
    if (rawOptions.mnemonic !== undefined || rawOptions.list || rawOptions.version || rawOptions.donate) {
      legacyError('--recover cannot be combined with --mnemonic, --list, --version, or --donate');
      return 1;
    }
    if (!rawOptions.chain.trim()) {
      legacyError('this chain is not supported!');
      return 1;
    }
  }
  const options = normalizeParsedOptions(rawOptions);
  const chainService = new ChainConfigService();
  if (rawOptions.list) {
    const command = new ListChainsCommand(chainService, await createWalletService(chainService));
    const result = await command.execute(options);
    const chains = result.data?.['chains'] as Array<{ id: string; title: string }> | undefined;
    if (result.success && chains) {
      new OutputServiceImpl().displayChainList(chains);
      return 0;
    }
    legacyError(result.error ?? 'failed to list chains');
    return result.exitCode || 1;
  }

  if (rawOptions.version) {
    console.log(PACKAGE_VERSION);
    return 0;
  }

  if (rawOptions.donate) {
    const result = await new DonateCommand().execute(options);
    if (result.message) console.log(result.message);
    return result.exitCode;
  }

  try {
    options.chain = await chainService.resolveChainId(options.chain);
  } catch {
    legacyError('this chain is not supported!');
    return 1;
  }

  if (isMnemonicOnly(rawOptions.mnemonic)) {
    const result = await new MnemonicCommand(chainService).execute({ ...options, geek: false });
    if (result.error) legacyError(result.error);
    return result.exitCode;
  }

  const chainConfig = await chainService.loadChainConfig(options.chain);
  return runWallet(rawOptions, options, chainService, chainConfig);
}

if (isMainThread) {
  runCli().then((status) => {
    process.exitCode = status;
  }).catch((error: unknown) => {
    legacyError(error instanceof Error ? error.message : 'An unexpected error occurred');
    process.exitCode = 1;
  });
} else {
  const port = parentPort;
  createWalletService()
    .then((service) => service.generateWallet(workerData as WalletGenerationOptions))
    .then((result) => port?.postMessage(result))
    .catch((error: unknown) => port?.postMessage({
      addresses: [],
      error: error instanceof Error ? error.message : 'Wallet worker failed',
    } satisfies WalletResult));
}
