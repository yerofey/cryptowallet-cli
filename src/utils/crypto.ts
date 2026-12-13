/**
 * Cryptographic utility functions with proper TypeScript types
 */

import bip39 from 'bip39';
import { randomBytes } from 'crypto';
import { MnemonicLength, MnemonicOptions } from '../types/wallet.js';

/**
 * Generate a cryptographically secure mnemonic phrase
 * @param options Mnemonic generation options
 * @returns Generated mnemonic phrase
 */
export function generateMnemonic(options: MnemonicOptions = {}): string {
  const { length = 12, language = 'english' } = options;
  
  // Map mnemonic length to entropy bits
  const entropyBits: Record<MnemonicLength, number> = {
    12: 128,
    15: 160,
    18: 192,
    21: 224,
    24: 256,
  };

  const entropy = entropyBits[length];
  if (!entropy) {
    throw new Error(`Invalid mnemonic length: ${length}. Supported lengths: 12, 15, 18, 21, 24`);
  }

  try {
    // Set wordlist if language is specified
    if (language !== 'english') {
      const wordlist = bip39.wordlists[language as keyof typeof bip39.wordlists];
      if (!wordlist) {
        throw new Error(`Unsupported language: ${language}`);
      }
      bip39.setDefaultWordlist(language);
    }

    return bip39.generateMnemonic(entropy);
  } catch (error) {
    throw new Error(`Failed to generate mnemonic: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Validate a mnemonic phrase
 * @param mnemonic Mnemonic phrase to validate
 * @param language Language to validate against (optional)
 * @returns Whether the mnemonic is valid
 */
export function validateMnemonic(mnemonic: string, language: string = 'english'): boolean {
  if (!mnemonic || typeof mnemonic !== 'string') {
    return false;
  }

  try {
    // Set wordlist if language is specified
    if (language !== 'english') {
      const wordlist = bip39.wordlists[language as keyof typeof bip39.wordlists];
      if (!wordlist) {
        return false;
      }
      bip39.setDefaultWordlist(language);
    }

    return bip39.validateMnemonic(mnemonic.trim());
  } catch {
    return false;
  }
}

/**
 * Convert mnemonic to seed
 * @param mnemonic Mnemonic phrase
 * @param passphrase Optional passphrase
 * @returns Promise resolving to seed buffer
 */
export async function mnemonicToSeed(mnemonic: string, passphrase: string = ''): Promise<Buffer> {
  if (!validateMnemonic(mnemonic)) {
    throw new Error('Invalid mnemonic phrase');
  }

  try {
    return await bip39.mnemonicToSeed(mnemonic, passphrase);
  } catch (error) {
    throw new Error(`Failed to convert mnemonic to seed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Convert mnemonic to entropy
 * @param mnemonic Mnemonic phrase
 * @returns Entropy as hex string
 */
export function mnemonicToEntropy(mnemonic: string): string {
  if (!validateMnemonic(mnemonic)) {
    throw new Error('Invalid mnemonic phrase');
  }

  try {
    return bip39.mnemonicToEntropy(mnemonic);
  } catch (error) {
    throw new Error(`Failed to convert mnemonic to entropy: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Generate cryptographically secure random bytes
 * @param length Number of bytes to generate
 * @returns Random bytes as Buffer
 */
export function generateRandomBytes(length: number): Buffer {
  if (length <= 0) {
    throw new Error('Length must be positive');
  }

  try {
    return randomBytes(length);
  } catch (error) {
    throw new Error(`Failed to generate random bytes: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Generate a random hex string
 * @param length Number of bytes (hex string will be 2x this length)
 * @returns Random hex string
 */
export function generateRandomHex(length: number): string {
  return generateRandomBytes(length).toString('hex');
}

/**
 * Validate hex string format
 * @param hex Hex string to validate
 * @returns Whether the string is valid hex
 */
export function isValidHex(hex: string): boolean {
  if (!hex || typeof hex !== 'string') {
    return false;
  }

  return /^[0-9a-fA-F]+$/.test(hex) && hex.length % 2 === 0;
}

/**
 * Normalize hex string (remove 0x prefix, ensure lowercase)
 * @param hex Hex string to normalize
 * @returns Normalized hex string
 */
export function normalizeHex(hex: string): string {
  if (!hex || typeof hex !== 'string') {
    throw new Error('Invalid hex string');
  }

  let normalized = hex.toLowerCase();
  if (normalized.startsWith('0x')) {
    normalized = normalized.slice(2);
  }

  if (!isValidHex(normalized)) {
    throw new Error('Invalid hex format');
  }

  return normalized;
}

/**
 * Convert buffer to hex string
 * @param buffer Buffer to convert
 * @param prefix Whether to add 0x prefix
 * @returns Hex string
 */
export function bufferToHex(buffer: Buffer, prefix: boolean = false): string {
  const hex = buffer.toString('hex');
  return prefix ? `0x${hex}` : hex;
}

/**
 * Convert hex string to buffer
 * @param hex Hex string to convert
 * @returns Buffer
 */
export function hexToBuffer(hex: string): Buffer {
  const normalized = normalizeHex(hex);
  return Buffer.from(normalized, 'hex');
}

/**
 * Supported mnemonic lengths
 */
export const SUPPORTED_MNEMONIC_LENGTHS: MnemonicLength[] = [12, 15, 18, 21, 24];

/**
 * Default mnemonic length
 */
export const DEFAULT_MNEMONIC_LENGTH: MnemonicLength = 12;

/**
 * Supported languages for mnemonic generation
 */
export const SUPPORTED_LANGUAGES = [
  'english',
  'japanese',
  'chinese_simplified',
  'chinese_traditional',
  'french',
  'italian',
  'korean',
  'spanish',
] as const;

export type SupportedLanguage = typeof SUPPORTED_LANGUAGES[number];