import { stripAnsi } from './cli-runner.js';

/** Extract BIP39 words from CLI stdout (skips headers and emoji lines). */
export function extractMnemonicWords(stdout: string): string[] {
  const plain = stripAnsi(stdout);
  const line = plain
    .split('\n')
    .map((l) => l.trim())
    .find((l) => {
      const text = l.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s]+/u, '');
      const words = text.split(/\s+/).filter(Boolean);
      return words.length >= 12 && words.every((w) => /^[a-z]+$/.test(w));
    });
  if (!line) {
    return [];
  }
  const text = line.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s]+/u, '');
  return text.split(/\s+/).filter(Boolean);
}

export function expectHasEthAddress(stdout: string): void {
  expect(stripAnsi(stdout)).toMatch(/0x[a-fA-F0-9]{40}/);
}

export function expectHasBtcAddress(stdout: string): void {
  expect(stripAnsi(stdout)).toMatch(/(bc1|1|3)[a-zA-HJ-NP-Z0-9]+/);
}

/** Wallet address lines use 👛 in master-style output. */
export function countWalletAddresses(stdout: string): number {
  return stripAnsi(stdout).split('\n').filter((l) => l.includes('👛')).length;
}

export function firstWalletAddress(stdout: string): string | undefined {
  const line = stripAnsi(stdout)
    .split('\n')
    .find((l) => l.includes('👛'));
  if (!line) {
    return undefined;
  }
  return line.replace(/^.*👛\s*/, '').trim();
}
