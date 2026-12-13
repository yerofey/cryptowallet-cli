/**
 * Unit tests for CLI options parsing (bun:test)
 */

import { describe, test, expect, beforeEach, afterEach, afterAll, mock } from 'bun:test';
import type { CliOptions } from '../../src/types/cli.js';

const mockProgram = {
  parse: mock(() => mockProgram),
  opts: mock(() => ({})),
  help: mock(() => {}),
  option: mock(() => mockProgram),
  name: mock(() => mockProgram),
  description: mock(() => mockProgram),
  version: mock(() => mockProgram),
  allowUnknownOption: mock(() => mockProgram),
  showHelpAfterError: mock(() => mockProgram),
};

mock.module('commander', () => ({
  program: mockProgram,
}));

const { parseCliOptions, getCliOptions, hasNoOptions, displayHelp } = await import(
  '../../src/cli/options.js'
);

afterAll(() => {
  mock.restore();
});

afterEach(() => {
  mock.restore();
  mock.module('commander', () => ({
    program: mockProgram,
  }));
});

describe('CLI Options Parsing', () => {
  beforeEach(() => {
    mockProgram.parse.mockClear();
    mockProgram.opts.mockClear();
    mockProgram.help.mockClear();
    mockProgram.opts.mockImplementation(() => ({}));
  });

  describe('parseCliOptions', () => {
    test('should return default options when no arguments provided', () => {
      mockProgram.opts.mockImplementation(() => ({}));

      const options = parseCliOptions([]);

      expect(options).toEqual({
        chain: 'EVM',
        copy: false,
        csv: undefined,
        format: undefined,
        filename: undefined,
        geek: false,
        list: false,
        mnemonic: undefined,
        number: undefined,
        output: undefined,
        prefix: undefined,
        prefixSensitive: undefined,
        qr: false,
        suffix: undefined,
        suffixSensitive: undefined,
        threads: undefined,
        version: false,
        donate: false,
      });
    });

    test('should parse chain option correctly', () => {
      mockProgram.opts.mockImplementation(() => ({ chain: 'BTC' }));

      const options = parseCliOptions(['-c', 'BTC']);

      expect(options.chain).toBe('BTC');
    });

    test('should parse boolean flags correctly', () => {
      mockProgram.opts.mockImplementation(() => ({
        copy: true,
        geek: true,
        list: true,
        qr: true,
        version: true,
        donate: true,
      }));

      const options = parseCliOptions(['-C', '-g', '-l', '-q', '-v', '--donate']);

      expect(options.copy).toBe(true);
      expect(options.geek).toBe(true);
      expect(options.list).toBe(true);
      expect(options.qr).toBe(true);
      expect(options.version).toBe(true);
      expect(options.donate).toBe(true);
    });

    test('should parse string options correctly', () => {
      mockProgram.opts.mockImplementation(() => ({
        format: 'bech32',
        filename: 'output.csv',
        output: 'json',
        prefix: 'abc',
        prefixSensitive: 'ABC',
        suffix: 'xyz',
        suffixSensitive: 'XYZ',
      }));

      const options = parseCliOptions([
        '-f',
        'bech32',
        '-F',
        'output.csv',
        '-o',
        'json',
        '-p',
        'abc',
        '-P',
        'ABC',
        '-s',
        'xyz',
        '-S',
        'XYZ',
      ]);

      expect(options.format).toBe('bech32');
      expect(options.filename).toBe('output.csv');
      expect(options.output).toBe('json');
      expect(options.prefix).toBe('abc');
      expect(options.prefixSensitive).toBe('ABC');
      expect(options.suffix).toBe('xyz');
      expect(options.suffixSensitive).toBe('XYZ');
    });

    test('should parse numeric options correctly', () => {
      mockProgram.opts.mockImplementation(() => ({
        number: '5',
        threads: '4',
      }));

      const options = parseCliOptions(['-n', '5', '-t', '4']);

      expect(options.number).toBe(5);
      expect(options.threads).toBe(4);
    });

    test('should handle mnemonic option variations', () => {
      mockProgram.opts.mockImplementation(() => ({ mnemonic: true }));
      let options = parseCliOptions(['-m']);
      expect(options.mnemonic).toBe(true);

      const testMnemonic =
        'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      mockProgram.opts.mockImplementation(() => ({ mnemonic: testMnemonic }));
      options = parseCliOptions(['-m', testMnemonic]);
      expect(options.mnemonic).toBe(testMnemonic);
    });

    test('should handle CSV option variations', () => {
      mockProgram.opts.mockImplementation(() => ({ csv: true }));
      let options = parseCliOptions(['-D']);
      expect(options.csv).toBe(true);

      mockProgram.opts.mockImplementation(() => ({ csv: 'custom.csv' }));
      options = parseCliOptions(['-D', 'custom.csv']);
      expect(options.csv).toBe('custom.csv');
    });
  });

  describe('hasNoOptions', () => {
    test('should return true for default options', () => {
      const defaultOptions: CliOptions = {
        chain: 'EVM',
        copy: false,
        geek: false,
        list: false,
        qr: false,
        version: false,
        donate: false,
      };

      expect(hasNoOptions(defaultOptions)).toBe(true);
    });

    test('should return false when meaningful options are provided', () => {
      expect(
        hasNoOptions({
          chain: 'EVM',
          copy: false,
          geek: false,
          list: true,
          qr: false,
          version: false,
          donate: false,
        })
      ).toBe(false);

      expect(
        hasNoOptions({
          chain: 'EVM',
          copy: false,
          geek: false,
          list: false,
          qr: false,
          version: false,
          donate: false,
          prefix: 'abc',
        })
      ).toBe(false);

      expect(
        hasNoOptions({
          chain: 'BTC',
          copy: false,
          geek: false,
          list: false,
          qr: false,
          version: false,
          donate: false,
        })
      ).toBe(false);
    });

    test('should handle undefined values correctly', () => {
      expect(
        hasNoOptions({
          chain: 'EVM',
          copy: false,
          geek: false,
          list: false,
          qr: false,
          version: false,
          donate: false,
          prefix: undefined,
          suffix: undefined,
          mnemonic: undefined,
        })
      ).toBe(true);
    });
  });

  describe('getCliOptions', () => {
    test('should return cached options on subsequent calls', () => {
      mockProgram.opts.mockImplementation(() => ({ chain: 'BTC' }));

      const options1 = getCliOptions();
      const options2 = getCliOptions();

      expect(options1).toBe(options2);
      expect(mockProgram.parse).toHaveBeenCalledTimes(1);
    });
  });

  describe('displayHelp', () => {
    test('should call program.help()', () => {
      displayHelp();
      expect(mockProgram.help).toHaveBeenCalled();
    });
  });

  describe('Option Validation', () => {
    test('should handle invalid numeric values gracefully', () => {
      mockProgram.opts.mockImplementation(() => ({
        number: 'invalid',
        threads: 'not-a-number',
      }));

      const options = parseCliOptions(['-n', 'invalid', '-t', 'not-a-number']);

      expect(options.number).toBeNaN();
      expect(options.threads).toBeNaN();
    });

    test('should preserve string values as-is', () => {
      const specialChars = '!@#$%^&*()';
      mockProgram.opts.mockImplementation(() => ({
        prefix: specialChars,
        format: 'custom-format',
      }));

      const options = parseCliOptions(['-p', specialChars, '-f', 'custom-format']);

      expect(options.prefix).toBe(specialChars);
      expect(options.format).toBe('custom-format');
    });
  });

  describe('Type Safety', () => {
    test('should return properly typed CliOptions', () => {
      mockProgram.opts.mockImplementation(() => ({
        chain: 'ETH',
        number: '3',
        geek: true,
      }));

      const options = parseCliOptions(['-c', 'ETH', '-n', '3', '-g']);

      expect(typeof options.chain).toBe('string');
      expect(typeof options.number).toBe('number');
      expect(typeof options.geek).toBe('boolean');
      expect(typeof options.copy).toBe('boolean');
      expect(typeof options.list).toBe('boolean');
      expect(typeof options.qr).toBe('boolean');
      expect(typeof options.version).toBe('boolean');
      expect(typeof options.donate).toBe('boolean');
    });

    test('should handle optional properties correctly', () => {
      mockProgram.opts.mockImplementation(() => ({}));

      const options = parseCliOptions([]);

      expect(options.format).toBeUndefined();
      expect(options.filename).toBeUndefined();
      expect(options.output).toBeUndefined();
      expect(options.prefix).toBeUndefined();
      expect(options.suffix).toBeUndefined();
      expect(options.mnemonic).toBeUndefined();
      expect(options.number).toBeUndefined();
      expect(options.threads).toBeUndefined();
    });
  });
});
