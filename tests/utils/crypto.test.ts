/**
 * Tests for cryptographic utilities
 */

import {
  generateMnemonic,
  validateMnemonic,
  mnemonicToSeed,
  mnemonicToEntropy,
  generateRandomBytes,
  generateRandomHex,
  isValidHex,
  normalizeHex,
  bufferToHex,
  hexToBuffer,
  SUPPORTED_MNEMONIC_LENGTHS,
  DEFAULT_MNEMONIC_LENGTH,
} from '../../src/utils/crypto.js';

describe('Crypto Utils', () => {
  describe('generateMnemonic', () => {
    it('should generate a 12-word mnemonic by default', () => {
      const mnemonic = generateMnemonic();
      expect(mnemonic.split(' ')).toHaveLength(12);
      expect(validateMnemonic(mnemonic)).toBe(true);
    });

    it('should generate mnemonics of different lengths', () => {
      const lengths = [12, 15, 18, 21, 24] as const;
      
      for (const length of lengths) {
        const mnemonic = generateMnemonic({ length });
        expect(mnemonic.split(' ')).toHaveLength(length);
        expect(validateMnemonic(mnemonic)).toBe(true);
      }
    });

    it('should throw error for invalid mnemonic length', () => {
      expect(() => generateMnemonic({ length: 13 as any })).toThrow('Invalid mnemonic length');
    });

    it('should generate different mnemonics on each call', () => {
      const mnemonic1 = generateMnemonic();
      const mnemonic2 = generateMnemonic();
      expect(mnemonic1).not.toBe(mnemonic2);
    });
  });

  describe('validateMnemonic', () => {
    it('should validate correct mnemonics', () => {
      const mnemonic = generateMnemonic();
      expect(validateMnemonic(mnemonic)).toBe(true);
    });

    it('should reject invalid mnemonics', () => {
      expect(validateMnemonic('invalid mnemonic phrase')).toBe(false);
      expect(validateMnemonic('abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about invalid')).toBe(false);
    });

    it('should handle empty or null input', () => {
      expect(validateMnemonic('')).toBe(false);
      expect(validateMnemonic(null as any)).toBe(false);
      expect(validateMnemonic(undefined as any)).toBe(false);
    });

    it('should trim whitespace', () => {
      const mnemonic = generateMnemonic();
      expect(validateMnemonic(`  ${mnemonic}  `)).toBe(true);
    });
  });

  describe('mnemonicToSeed', () => {
    it('should convert mnemonic to seed', async () => {
      const mnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      const seed = await mnemonicToSeed(mnemonic);
      
      expect(seed).toBeInstanceOf(Buffer);
      expect(seed.length).toBe(64); // 512 bits = 64 bytes
    });

    it('should use passphrase if provided', async () => {
      const mnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      const seed1 = await mnemonicToSeed(mnemonic);
      const seed2 = await mnemonicToSeed(mnemonic, 'passphrase');
      
      expect(seed1).not.toEqual(seed2);
    });

    it('should reject invalid mnemonic', async () => {
      await expect(mnemonicToSeed('invalid mnemonic')).rejects.toThrow('Invalid mnemonic phrase');
    });
  });

  describe('mnemonicToEntropy', () => {
    it('should convert mnemonic to entropy', () => {
      const mnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      const entropy = mnemonicToEntropy(mnemonic);
      
      expect(typeof entropy).toBe('string');
      expect(entropy.length).toBe(32); // 128 bits = 32 hex chars
      expect(isValidHex(entropy)).toBe(true);
    });

    it('should reject invalid mnemonic', () => {
      expect(() => mnemonicToEntropy('invalid mnemonic')).toThrow('Invalid mnemonic phrase');
    });
  });

  describe('generateRandomBytes', () => {
    it('should generate random bytes of specified length', () => {
      const bytes = generateRandomBytes(32);
      expect(bytes).toBeInstanceOf(Buffer);
      expect(bytes.length).toBe(32);
    });

    it('should generate different bytes on each call', () => {
      const bytes1 = generateRandomBytes(16);
      const bytes2 = generateRandomBytes(16);
      expect(bytes1).not.toEqual(bytes2);
    });

    it('should throw error for invalid length', () => {
      expect(() => generateRandomBytes(0)).toThrow('Length must be positive');
      expect(() => generateRandomBytes(-1)).toThrow('Length must be positive');
    });
  });

  describe('generateRandomHex', () => {
    it('should generate random hex string', () => {
      const hex = generateRandomHex(16);
      expect(typeof hex).toBe('string');
      expect(hex.length).toBe(32); // 16 bytes = 32 hex chars
      expect(isValidHex(hex)).toBe(true);
    });

    it('should generate different hex strings on each call', () => {
      const hex1 = generateRandomHex(16);
      const hex2 = generateRandomHex(16);
      expect(hex1).not.toBe(hex2);
    });
  });

  describe('isValidHex', () => {
    it('should validate correct hex strings', () => {
      expect(isValidHex('deadbeef')).toBe(true);
      expect(isValidHex('DEADBEEF')).toBe(true);
      expect(isValidHex('123456789abcdef0')).toBe(true);
    });

    it('should reject invalid hex strings', () => {
      expect(isValidHex('xyz')).toBe(false);
      expect(isValidHex('deadbee')).toBe(false); // odd length
      expect(isValidHex('')).toBe(false);
      expect(isValidHex(null as any)).toBe(false);
    });
  });

  describe('normalizeHex', () => {
    it('should normalize hex strings', () => {
      expect(normalizeHex('0xDEADBEEF')).toBe('deadbeef');
      expect(normalizeHex('DEADBEEF')).toBe('deadbeef');
      expect(normalizeHex('deadbeef')).toBe('deadbeef');
    });

    it('should throw error for invalid hex', () => {
      expect(() => normalizeHex('xyz')).toThrow('Invalid hex format');
      expect(() => normalizeHex('')).toThrow('Invalid hex string');
    });
  });

  describe('bufferToHex and hexToBuffer', () => {
    it('should convert between buffer and hex', () => {
      const originalBuffer = Buffer.from('hello world', 'utf8');
      const hex = bufferToHex(originalBuffer);
      const convertedBuffer = hexToBuffer(hex);
      
      expect(convertedBuffer).toEqual(originalBuffer);
    });

    it('should handle hex prefix option', () => {
      const buffer = Buffer.from([0xde, 0xad, 0xbe, 0xef]);
      const hexWithPrefix = bufferToHex(buffer, true);
      const hexWithoutPrefix = bufferToHex(buffer, false);
      
      expect(hexWithPrefix).toBe('0xdeadbeef');
      expect(hexWithoutPrefix).toBe('deadbeef');
    });
  });

  describe('constants', () => {
    it('should export correct supported mnemonic lengths', () => {
      expect(SUPPORTED_MNEMONIC_LENGTHS).toEqual([12, 15, 18, 21, 24]);
    });

    it('should export correct default mnemonic length', () => {
      expect(DEFAULT_MNEMONIC_LENGTH).toBe(12);
    });
  });
});