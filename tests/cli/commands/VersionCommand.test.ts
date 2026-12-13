/**
 * Tests for VersionCommand
 */

import { VersionCommand } from '../../../src/cli/commands/VersionCommand.js';
import type { ParsedCliOptions } from '../../../src/types/cli.js';
import { PACKAGE_VERSION } from '../../../src/version.js';

const versionEnvironment = ['BUILD_TIME', 'GIT_COMMIT', 'COMMIT_SHA'] as const;

describe('VersionCommand', () => {
  let command: VersionCommand;
  let mockOptions: ParsedCliOptions;
  let originalEnvironment: Record<typeof versionEnvironment[number], string | undefined>;

  beforeEach(() => {
    command = new VersionCommand();
    mockOptions = {
      chain: 'BTC',
      filename: 'test.csv',
      format: '',
      geek: false,
      mnemonic: '',
      number: 1,
      prefix: '',
      prefixIsCaseSensitive: false,
      suffix: '',
      suffixIsCaseSensitive: false,
    };

    originalEnvironment = {
      BUILD_TIME: process.env['BUILD_TIME'],
      GIT_COMMIT: process.env['GIT_COMMIT'],
      COMMIT_SHA: process.env['COMMIT_SHA'],
    };
    for (const key of versionEnvironment) delete process.env[key];
  });

  afterEach(() => {
    for (const key of versionEnvironment) {
      const value = originalEnvironment[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  describe('getCommandName', () => {
    it('should return correct command name', () => {
      expect(command.getCommandName()).toBe('version');
    });
  });

  describe('getDescription', () => {
    it('should return correct description', () => {
      expect(command.getDescription()).toBe('Display version information');
    });
  });

  describe('validation', () => {
    it('should always validate successfully', async () => {
      const result = await command['validate'](mockOptions);

      expect(result.isValid).toBe(true);
      expect(result.error).toBeUndefined();
      expect(result.options).toBe(mockOptions);
    });
  });

  describe('execution', () => {
    it('should execute successfully with simple version', async () => {
      const result = await command['executeCommand'](mockOptions);

      expect(result.success).toBe(true);
      expect(result.message).toBe(`cryptowallet-cli v${PACKAGE_VERSION}`);
      expect(result.data).toEqual({ version: PACKAGE_VERSION });
    });

    it('should execute successfully with detailed version in geek mode', async () => {
      const geekOptions = { ...mockOptions, geek: true };

      const result = await command['executeCommand'](geekOptions);

      expect(result.success).toBe(true);
      expect(result.message).toContain(`cryptowallet-cli v${PACKAGE_VERSION}`);
      expect(result.message).toContain(`Version: ${PACKAGE_VERSION}`);
      expect(result.message).toContain('Node.js:');
      expect(result.message).toContain('Platform:');
      expect(result.message).toContain('Memory:');
      expect(result.message).toContain('Features:');
      expect(result.data).toHaveProperty('version');
      expect(result.data).toHaveProperty('system');
    });

    it('should include build time from environment', async () => {
      process.env['BUILD_TIME'] = '2024-01-01T00:00:00.000Z';
      const geekOptions = { ...mockOptions, geek: true };

      const result = await command['executeCommand'](geekOptions);

      expect(result.success).toBe(true);
      expect(result.message).toContain('Build Time: 2024-01-01T00:00:00.000Z');
    });

    it('should include commit hash from environment', async () => {
      process.env['GIT_COMMIT'] = 'abc123def456';
      const geekOptions = { ...mockOptions, geek: true };

      const result = await command['executeCommand'](geekOptions);

      expect(result.success).toBe(true);
      expect(result.message).toContain('Commit: abc123def456');
    });

    it('should include commit hash from COMMIT_SHA environment', async () => {
      process.env['COMMIT_SHA'] = 'def456abc123';
      const geekOptions = { ...mockOptions, geek: true };

      const result = await command['executeCommand'](geekOptions);

      expect(result.success).toBe(true);
      expect(result.message).toContain('Commit: def456abc123');
    });

  });

  describe('version information methods', () => {
    it('should classify version and source information', async () => {
      await command.execute(mockOptions);
      expect(command.isDevelopmentBuild()).toBe(true);
    });

    it('should classify a known commit according to the package version', async () => {
      process.env['GIT_COMMIT'] = 'abc123';
      await command.execute(mockOptions);
      expect(command.isDevelopmentBuild()).toBe(/dev|alpha|beta/.test(PACKAGE_VERSION));
    });

    it('should return short version', async () => {
      await command.execute(mockOptions);
      
      expect(command.getShortVersion()).toBe(PACKAGE_VERSION);
    });

    it('should return full version with commit', async () => {
      process.env['GIT_COMMIT'] = 'abc123def456';
      await command.execute(mockOptions);
      
      expect(command.getFullVersion()).toBe(`v${PACKAGE_VERSION} (abc123de)`);
    });

    it('should return full version without commit', async () => {
      await command.execute(mockOptions);
      
      expect(command.getFullVersion()).toBe(`v${PACKAGE_VERSION}`);
    });

    it('should handle unknown version', () => {
      expect(command.getShortVersion()).toBe('unknown');
      expect(command.getFullVersion()).toBe('unknown');
    });
  });

  describe('usage information', () => {
    it('should provide usage examples', () => {
      const examples = command.getUsageExamples();
      
      expect(examples).toContain('cw -v                        # Show version');
      expect(examples).toContain('cw --version                 # Show version');
      expect(examples.length).toBeGreaterThan(0);
    });

    it('should provide supported options', () => {
      const options = command.getSupportedOptions();
      
      expect(options).toContain('-v, --version                Display version information');
      expect(options).toContain('--geek                       Show detailed system information');
      expect(options.length).toBeGreaterThan(0);
    });
  });

  describe('integration with base class', () => {
    it('should execute full command flow successfully', async () => {
      const result = await command.execute(mockOptions);

      expect(result.success).toBe(true);
      expect(result.exitCode).toBe(0);
      expect(result.message).toBe(`cryptowallet-cli v${PACKAGE_VERSION}`);
    });
  });
});