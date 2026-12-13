/**
 * Tests for MnemonicCommand (bun:test)
 */

import { MnemonicCommand } from '../../../src/cli/commands/MnemonicCommand.js';
import { MnemonicService } from '../../../src/core/services/MnemonicService.js';
import type { ChainConfigService } from '../../../src/core/chain/ChainConfigService.js';
import type { ParsedCliOptions } from '../../../src/types/cli.js';
import { ChainNotSupportedError } from '../../../src/types/errors.js';

const TEST_MNEMONIC =
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';

const mockChainService = {
  resolveChainId: jest.fn().mockImplementation((id: string) => Promise.resolve(id.toUpperCase())),
} as unknown as ChainConfigService;

describe('MnemonicCommand', () => {
  let command: MnemonicCommand;
  let mockOptions: ParsedCliOptions;
  let generateSpy: ReturnType<typeof jest.spyOn>;
  let validateSpy: ReturnType<typeof jest.spyOn>;

  beforeEach(() => {
    command = new MnemonicCommand(mockChainService);
    mockOptions = {
      chain: 'BTC',
      filename: 'test.csv',
      format: '',
      geek: false,
      mnemonic: '',
      number: 12,
      prefix: '',
      prefixIsCaseSensitive: false,
      suffix: '',
      suffixIsCaseSensitive: false,
    };

    generateSpy = jest.spyOn(MnemonicService.prototype, 'generateMnemonic').mockResolvedValue({
      mnemonic: TEST_MNEMONIC,
      type: 'bip39',
      isBip39Compatible: true,
      metadata: { wordCount: 12, entropyBits: 128, language: 'english' },
    });

    validateSpy = jest.spyOn(MnemonicService.prototype, 'validateMnemonic').mockResolvedValue(true);

    jest.spyOn(MnemonicService.prototype, 'getSupportedLengths').mockReturnValue([12, 15, 18, 21, 24]);

    jest.clearAllMocks();
    (mockChainService.resolveChainId as ReturnType<typeof jest.fn>).mockImplementation((id: string) =>
      Promise.resolve(id.toUpperCase())
    );
  });

  afterEach(() => {
    generateSpy.mockRestore();
    validateSpy.mockRestore();
    jest.restoreAllMocks();
  });

  it('returns command metadata', () => {
    expect(command.getCommandName()).toBe('mnemonic');
    expect(command.getDescription()).toBe('Generate or validate mnemonic phrases');
  });

  describe('validation', () => {
    it('accepts generation mode with default word count', async () => {
      const result = await command['validate'](mockOptions);
      expect(result.isValid).toBe(true);
    });

    it('rejects mnemonic with wrong word count in validate mode', async () => {
      const result = await command['validate']({
        ...mockOptions,
        mnemonic: 'one two three',
      });
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Invalid mnemonic length: 3 words');
    });

    it('rejects unsupported chain when resolving', async () => {
      (mockChainService.resolveChainId as ReturnType<typeof jest.fn>).mockRejectedValueOnce(
        new ChainNotSupportedError("Chain 'INVALID' is not supported")
      );
      const result = await command['validate']({
        ...mockOptions,
        mnemonic: TEST_MNEMONIC,
        chain: 'INVALID',
      });
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('not supported');
    });
  });

  describe('generation', () => {
    it('generates mnemonic via MnemonicService', async () => {
      const result = await command['executeCommand'](mockOptions);

      expect(result.success).toBe(true);
      expect(result.data?.mnemonic).toBe(TEST_MNEMONIC);
      expect(result.data?.wordCount).toBe(12);
      expect(generateSpy).toHaveBeenCalledWith(
        expect.objectContaining({ chainId: 'BTC', length: 12, language: 'english' })
      );
    });

    it('uses requested word count', async () => {
      generateSpy.mockResolvedValueOnce({
        mnemonic: TEST_MNEMONIC,
        type: 'bip39',
        isBip39Compatible: true,
        metadata: { wordCount: 24, entropyBits: 256, language: 'english' },
      });

      const result = await command['executeCommand']({ ...mockOptions, mnemonic: '24' });

      expect(result.success).toBe(true);
      expect(result.data?.wordCount).toBe(24);
      expect(generateSpy).toHaveBeenCalledWith(expect.objectContaining({ length: 24 }));
    });

    it('surfaces generation errors', async () => {
      generateSpy.mockRejectedValueOnce(new Error('Generation failed'));

      const result = await command['executeCommand'](mockOptions);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Mnemonic generation failed');
    });
  });

  describe('validation execution', () => {
    it('validates mnemonic phrase', async () => {
      const result = await command['executeCommand']({
        ...mockOptions,
        mnemonic: TEST_MNEMONIC,
      });

      expect(result.success).toBe(true);
      expect(result.message).toContain('valid');
      expect(validateSpy).toHaveBeenCalledWith(TEST_MNEMONIC, 'BTC');
    });

    it('fails when chain validation fails', async () => {
      validateSpy.mockResolvedValueOnce(false);

      const result = await command['executeCommand']({
        ...mockOptions,
        mnemonic: TEST_MNEMONIC,
        chain: 'BTC',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('validation failed');
    });
  });

  describe('helpers', () => {
    it('reports entropy bits by word count', () => {
      expect(command['getEntropyBits'](12)).toBe(128);
      expect(command['getEntropyBits'](24)).toBe(256);
    });

    it('lists supported lengths and usage', () => {
      expect(command.getSupportedLengths()).toEqual([12, 15, 18, 21, 24]);
      expect(command.getUsageExamples().length).toBeGreaterThan(0);
      expect(command.getSupportedOptions().length).toBeGreaterThan(0);
    });
  });

  describe('execute()', () => {
    it('runs generation through BaseCommand', async () => {
      const result = await command.execute(mockOptions);
      expect(result.success).toBe(true);
      expect(result.exitCode).toBe(0);
    });
  });
});
