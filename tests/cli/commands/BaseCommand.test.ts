/**
 * Tests for BaseCommand abstract class
 */

import { BaseCommand } from '../../../src/cli/commands/BaseCommand.js';
import type { 
  ParsedCliOptions, 
  CommandResult, 
  CommandRunOptions,
  CliValidationResult 
} from '../../../src/types/cli.js';

/**
 * Concrete implementation of BaseCommand for testing
 */
class TestCommand extends BaseCommand {
  private shouldValidationFail = false;
  private shouldExecutionFail = false;
  private validationWarnings: string[] = [];

  constructor() {
    super();
  }

  getCommandName(): string {
    return 'test';
  }

  getDescription(): string {
    return 'Test command for unit testing';
  }

  // Test control methods
  setValidationFailure(fail: boolean): void {
    this.shouldValidationFail = fail;
  }

  setExecutionFailure(fail: boolean): void {
    this.shouldExecutionFail = fail;
  }

  setValidationWarnings(warnings: string[]): void {
    this.validationWarnings = warnings;
  }

  protected async validate(options: ParsedCliOptions): Promise<CliValidationResult> {
    if (this.shouldValidationFail) {
      return {
        isValid: false,
        error: 'Validation failed for testing',
      };
    }

    return {
      isValid: true,
      ...(this.validationWarnings.length > 0 && { warnings: this.validationWarnings }),
      options,
    };
  }

  protected async executeCommand(
    options: ParsedCliOptions, 
    _context?: CommandRunOptions
  ): Promise<Partial<CommandResult>> {
    if (this.shouldExecutionFail) {
      throw new Error('Execution failed for testing');
    }

    return {
      message: `Test command executed with chain: ${options.chain}`,
      data: { testData: 'success' },
    };
  }
}

describe('BaseCommand', () => {
  let testCommand: TestCommand;
  let mockOptions: ParsedCliOptions;

  beforeEach(() => {
    testCommand = new TestCommand();
    mockOptions = {
      chain: 'BTC',
      filename: 'test.csv',
      format: 'bech32',
      geek: false,
      mnemonic: '',
      number: 1,
      prefix: '',
      prefixIsCaseSensitive: false,
      suffix: '',
      suffixIsCaseSensitive: false,
    };
  });

  describe('execute', () => {
    it('should execute successfully with valid options', async () => {
      const result = await testCommand.execute(mockOptions);

      expect(result.success).toBe(true);
      expect(result.exitCode).toBe(0);
      expect(result.message).toContain('Test command executed with chain: BTC');
      expect(result.data).toEqual({ testData: 'success' });
    });

    it('should fail when validation fails', async () => {
      testCommand.setValidationFailure(true);

      const result = await testCommand.execute(mockOptions);

      expect(result.success).toBe(false);
      expect(result.exitCode).toBe(1);
      expect(result.error).toBe('Validation failed for testing');
    });

    it('should show warnings but continue execution', async () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      testCommand.setValidationWarnings(['Test warning 1', 'Test warning 2']);

      const result = await testCommand.execute(mockOptions);

      expect(result.success).toBe(true);
      expect(consoleSpy).toHaveBeenCalledWith('Warning: Test warning 1');
      expect(consoleSpy).toHaveBeenCalledWith('Warning: Test warning 2');

      consoleSpy.mockRestore();
    });

    it('should handle execution errors gracefully', async () => {
      testCommand.setExecutionFailure(true);

      const result = await testCommand.execute(mockOptions);

      expect(result.success).toBe(false);
      expect(result.exitCode).toBe(1);
      expect(result.error).toBe('Execution failed for testing');
    });

    it('should handle non-Error exceptions', async () => {
      // Override executeCommand to throw a non-Error
      jest.spyOn(testCommand as any, 'executeCommand').mockRejectedValue('String error');

      const result = await testCommand.execute(mockOptions);

      expect(result.success).toBe(false);
      expect(result.exitCode).toBe(1);
      expect(result.error).toBe('String error');
    });
  });

  describe('validation helpers', () => {
    describe('validateChainId', () => {
      it('should validate correct chain IDs', () => {
        const result = testCommand['validateChainId']('BTC');
        expect(result.isValid).toBe(true);
        expect(result.error).toBeUndefined();
      });

      it('should reject empty chain IDs', () => {
        const result = testCommand['validateChainId']('');
        expect(result.isValid).toBe(false);
        expect(result.error).toBe('Chain ID is required');
      });

      it('should reject chain IDs with invalid characters', () => {
        const result = testCommand['validateChainId']('btc-test');
        expect(result.isValid).toBe(false);
        expect(result.error).toBe('Chain ID must contain only uppercase letters and numbers');
      });

      it('should accept chain IDs with numbers', () => {
        const result = testCommand['validateChainId']('BTC2');
        expect(result.isValid).toBe(true);
      });
    });

    describe('validateNumberOfAddresses', () => {
      it('should validate correct numbers', () => {
        const result = testCommand['validateNumberOfAddresses'](5);
        expect(result.isValid).toBe(true);
      });

      it('should reject numbers less than 1', () => {
        const result = testCommand['validateNumberOfAddresses'](0);
        expect(result.isValid).toBe(false);
        expect(result.error).toBe('Number of addresses must be at least 1');
      });

      it('should reject numbers greater than 1000', () => {
        const result = testCommand['validateNumberOfAddresses'](1001);
        expect(result.isValid).toBe(false);
        expect(result.error).toBe('Number of addresses cannot exceed 1000 for performance reasons');
      });

      it('should accept boundary values', () => {
        expect(testCommand['validateNumberOfAddresses'](1).isValid).toBe(true);
        expect(testCommand['validateNumberOfAddresses'](1000).isValid).toBe(true);
      });
    });

    describe('validateConstraints', () => {
      it('should validate when no constraints are provided', () => {
        const result = testCommand['validateConstraints']();
        expect(result.isValid).toBe(true);
        expect(result.warnings).toBeUndefined();
      });

      it('should validate single prefix constraint', () => {
        const result = testCommand['validateConstraints']('abc');
        expect(result.isValid).toBe(true);
      });

      it('should validate single suffix constraint', () => {
        const result = testCommand['validateConstraints'](undefined, 'xyz');
        expect(result.isValid).toBe(true);
      });

      it('should warn when both prefix and suffix are provided', () => {
        const result = testCommand['validateConstraints']('abc', 'xyz');
        expect(result.isValid).toBe(true);
        expect(result.warnings).toContain('Using both prefix and suffix constraints may significantly increase generation time');
      });

      it('should reject prefix longer than 10 characters', () => {
        const result = testCommand['validateConstraints']('abcdefghijk');
        expect(result.isValid).toBe(false);
        expect(result.error).toBe('Prefix cannot be longer than 10 characters for performance reasons');
      });

      it('should reject suffix longer than 10 characters', () => {
        const result = testCommand['validateConstraints'](undefined, 'abcdefghijk');
        expect(result.isValid).toBe(false);
        expect(result.error).toBe('Suffix cannot be longer than 10 characters for performance reasons');
      });

      it('should reject prefix with invalid characters', () => {
        const result = testCommand['validateConstraints']('abc-def');
        expect(result.isValid).toBe(false);
        expect(result.error).toBe('Prefix contains invalid characters. Only alphanumeric characters are allowed');
      });

      it('should reject suffix with invalid characters', () => {
        const result = testCommand['validateConstraints'](undefined, 'xyz@123');
        expect(result.isValid).toBe(false);
        expect(result.error).toBe('Suffix contains invalid characters. Only alphanumeric characters are allowed');
      });
    });

    describe('validateThreadCount', () => {
      it('should validate when no thread count is provided', () => {
        const result = testCommand['validateThreadCount']();
        expect(result.isValid).toBe(true);
      });

      it('should validate correct thread counts', () => {
        const result = testCommand['validateThreadCount'](4);
        expect(result.isValid).toBe(true);
      });

      it('should reject thread count less than 1', () => {
        const result = testCommand['validateThreadCount'](0);
        expect(result.isValid).toBe(false);
        expect(result.error).toBe('Thread count must be at least 1');
      });

      it('should reject thread count greater than 16', () => {
        const result = testCommand['validateThreadCount'](17);
        expect(result.isValid).toBe(false);
        expect(result.error).toBe('Thread count cannot exceed 16 for performance reasons');
      });

      it('should accept boundary values', () => {
        expect(testCommand['validateThreadCount'](1).isValid).toBe(true);
        expect(testCommand['validateThreadCount'](16).isValid).toBe(true);
      });
    });
  });

  describe('message formatting', () => {
    it('should format error messages with command name', () => {
      const formatted = testCommand['formatError']('Something went wrong');
      expect(formatted).toBe('test: Something went wrong');
    });

    it('should format success messages without modification', () => {
      const formatted = testCommand['formatSuccess']('Operation completed');
      expect(formatted).toBe('Operation completed');
    });
  });

  describe('abstract methods', () => {
    it('should return correct command name', () => {
      expect(testCommand.getCommandName()).toBe('test');
    });

    it('should return correct description', () => {
      expect(testCommand.getDescription()).toBe('Test command for unit testing');
    });
  });
});