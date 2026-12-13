/**
 * CLI Options Parser
 * TypeScript version of the original options.js with proper type definitions
 */

import { program, type Command } from 'commander';
import { CliOptions } from '../types/cli.js';

/**
 * Configure CLI options using Commander.js
 */
function configureOptions(): void {
  program
    .name('cw')
    .option('-c, --chain <ticker>', 'Wallet for specific blockchain', 'EVM')
    .option('-C, --copy', 'Copy the result to the clipboard')
    .option('-D, --csv [filename]', 'Save result into CSV file')
    .option(
      '-f, --format <format>',
      'Wallet format type (for cryptos with multiple wallet formats)'
    )
    .option(
      '-F, --filename <filename>',
      'Filename to output the data (works with -o argument)'
    )
    .option('-g, --geek', 'Display some more info (geeky)')
    .option('-l, --list', 'List all supported cryptos')
    .option(
      '-m, --mnemonic [mnemonic]',
      'Generate wallet from mnemonic string OR just a mnemonic string'
    )
    .option(
      '-n, --number <number>',
      'Number of wallets to generate (if supported)'
    )
    .option('-o, --output <format>', 'Return results into some file')
    .option('-p, --prefix <prefix>', 'Desired wallet prefix')
    .option(
      '-P, --prefix-sensitive <prefix>',
      'Desired wallet prefix (case-sensitive)'
    )
    .option('-q, --qr', 'Display QR Code for the wallet address')
    .option('--recover', 'Recover a wallet from a mnemonic read from standard input')
    .option('-s, --suffix <suffix>', 'Desired wallet suffix')
    .option(
      '-S, --suffix-sensitive <suffix>',
      'Desired wallet suffix (case-sensitive)'
    )
    .option(
      '-t, --threads <threads>',
      'Number of threads (cores) to use for wallet generation'
    )
    .option('-v, --version', 'Display package version')
    .option('--donate', 'Donate to the project')
    .allowUnknownOption(false);
}

/**
 * Parse command line arguments and return typed options
 */
export function parseCliOptions(argv?: string[]): CliOptions {
  configureOptions();
  
  if (argv) {
    program.parse(argv);
  } else {
    program.parse();
  }
  
  const opts = program.opts();
  
  // Convert commander options to our typed interface
  const options: CliOptions = {
    chain: opts['chain'] ?? 'EVM',
    copy: opts['copy'] ?? false,
    csv: opts['csv'],
    format: opts['format'],
    filename: opts['filename'],
    geek: opts['geek'] ?? false,
    list: opts['list'] ?? false,
    mnemonic: opts['mnemonic'],
    number: opts['number'] ? parseInt(opts['number'], 10) : undefined,
    output: opts['output'],
    prefix: opts['prefix'],
    prefixSensitive: opts['prefixSensitive'],
    qr: opts['qr'] ?? false,
    recover: opts['recover'],
    suffix: opts['suffix'],
    suffixSensitive: opts['suffixSensitive'],
    threads: opts['threads'] ? parseInt(opts['threads'], 10) : undefined,
    version: opts['version'] ?? false,
    donate: opts['donate'] ?? false,
  };
  
  return options;
}

/**
 * Get the parsed options (singleton pattern)
 */
let cachedOptions: CliOptions | null = null;

export function getCliOptions(): CliOptions {
  cachedOptions ??= parseCliOptions();
  return cachedOptions;
}

/**
 * Check if no options were provided
 */
export function hasNoOptions(options: CliOptions): boolean {
  const defaultOptions: CliOptions = {
    chain: 'EVM',
    copy: false,
    geek: false,
    list: false,
    qr: false,
    version: false,
    donate: false,
  };
  
  // Check if chain is different from default
  if (options.chain !== defaultOptions.chain) {
    return false;
  }
  
  // Compare all other properties
  const keys = Object.keys(options) as (keyof CliOptions)[];
  return keys.every(key => {
    if (key === 'chain') return true; // Already checked above
    return options[key] === defaultOptions[key] || options[key] === undefined;
  });
}

/**
 * Display help information
 */
export function displayHelp(): void {
  program.help();
}

/**
 * Get program instance for advanced usage
 */
export function getProgram(): Command {
  return program;
}
