/**
 * Normalize Commander options to ParsedCliOptions (master CW._prepareOptions parity)
 */

import type { CliOptions, ParsedCliOptions } from '../types/cli.js';
import type { ChainConfig } from '../types/chain.js';
import type { WalletResult } from '../types/wallet.js';
import type { CompleteWalletDisplayOptions } from '../core/services/OutputService.js';

export function normalizeParsedOptions(options?: CliOptions): ParsedCliOptions {
  const opts: CliOptions = {
    chain: 'EVM',
    copy: false,
    geek: false,
    list: false,
    qr: false,
    version: false,
    donate: false,
    ...options,
  };

  let filename = 'cw-output';
  let output = opts.output;

  if (opts.filename) {
    filename = opts.filename;
  }

  if (opts.csv !== undefined) {
    output = 'csv';
    if (typeof opts.csv === 'string' && opts.csv.length > 0) {
      filename = opts.csv;
    }
  }

  const prefix = opts.prefix ?? opts.prefixSensitive ?? '';
  const suffix = opts.suffix ?? opts.suffixSensitive ?? '';

  return {
    chain: opts.chain.trim() || 'EVM',
    filename,
    format: opts.format ?? '',
    geek: opts.geek ?? false,
    mnemonic: typeof opts.mnemonic === 'string' ? opts.mnemonic : '',
    number: opts.number ?? 1,
    numberSpecified: opts.number !== undefined,
    ...(output !== undefined && { output }),
    prefix,
    prefixIsCaseSensitive: opts.prefixSensitive !== undefined,
    suffix,
    suffixIsCaseSensitive: opts.suffixSensitive !== undefined,
    ...(opts.copy !== undefined && { copy: opts.copy }),
    ...(opts.qr !== undefined && { qr: opts.qr }),
    ...(opts.threads !== undefined && { threads: opts.threads }),
    ...(opts.csv !== undefined && { csv: opts.csv }),
  };
}

export function displayAsText(options: ParsedCliOptions): boolean {
  return options.output !== 'csv';
}

function chainSupportsFlag(chainConfig: ChainConfig, flag: string): boolean {
  return chainConfig.flags?.includes(flag) ?? false;
}

export function buildWalletDisplayOptions(
  result: WalletResult,
  chainConfig: ChainConfig,
  options: ParsedCliOptions
): CompleteWalletDisplayOptions {
  return {
    showQR: options.qr,
    chainId: options.chain,
    format: result.format ?? options.format,
    geek: options.geek,
    copy: options.copy,
    numberOfAddresses: options.numberSpecified === false ? undefined : options.number,
    prefix: options.prefix,
    suffix: options.suffix,
    prefixSupported: chainSupportsFlag(chainConfig, 'p'),
    suffixSupported: chainSupportsFlag(chainConfig, 's'),
    mnemonicRequested: options.mnemonic.length > 0,
    mnemonicSupported: chainSupportsFlag(chainConfig, 'm'),
    displayAsText: displayAsText(options),
    templateOptions: { useColors: true, useEmojis: true },
  };
}
