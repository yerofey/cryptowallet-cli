/**
 * Address highlighting for vanity prefix/suffix (parity with master Method.js)
 */

import chalk from 'chalk';

export interface VanityHighlightOptions {
  prefix?: string;
  suffix?: string;
  startsWithSymbols: string[];
}

function resolveStartingSymbol(address: string, startsWithSymbols: string[]): string {
  if (startsWithSymbols.length > 1) {
    return startsWithSymbols.find((symbol) => address.startsWith(symbol)) ?? '';
  }
  return startsWithSymbols[0] ?? '';
}

export function formatHighlightedAddress(
  address: string,
  options: VanityHighlightOptions
): string | null {
  const { prefix = '', suffix = '', startsWithSymbols } = options;
  if (!prefix && !suffix) {
    return null;
  }

  const startingSymbol = prefix ? resolveStartingSymbol(address, startsWithSymbols) : '';
  const prefixEnd = startingSymbol.length + prefix.length;
  const suffixStart = address.length - suffix.length;
  if (prefixEnd > suffixStart || !address.startsWith(startingSymbol)) {
    return null;
  }

  const highlightedPrefix = chalk.magenta(address.slice(startingSymbol.length, prefixEnd));
  const middle = address.slice(prefixEnd, suffixStart);
  const highlightedSuffix = chalk.magenta(address.slice(suffixStart));
  return `${startingSymbol}${highlightedPrefix}${middle}${highlightedSuffix}`;
}

export function addressMatchesVanity(
  address: string,
  prefixMatches: string[] | undefined,
  suffixMatches: string[] | undefined,
  prefix?: string,
  suffix?: string
): { prefixMatch: boolean; suffixMatch: boolean } {
  const prefixMatch = !!prefix && (prefixMatches?.includes(address) ?? false);
  const suffixMatch = !!suffix && (suffixMatches?.includes(address) ?? false);
  return { prefixMatch, suffixMatch };
}
