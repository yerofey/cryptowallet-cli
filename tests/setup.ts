/**
 * Global test setup for bun:test
 */

import { join } from 'path';
import { mock, afterAll } from 'bun:test';

declare global {
  var testConfig: {
    chainsDir: string;
    timeout: number;
    maxConcurrency: number;
  };
  var testUtils: {
    wait: (ms: number) => Promise<void>;
    retry: <T>(fn: () => Promise<T>, maxAttempts?: number, baseDelay?: number) => Promise<T>;
    generateTestMnemonic: () => string;
    validateWalletResult: (result: unknown) => boolean;
  };
}

global.testConfig = {
  chainsDir: join(process.cwd(), 'src/chains'),
  timeout: 60000,
  maxConcurrency: 4,
};

global.testUtils = {
  wait: (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms)),

  retry: async <T>(
    fn: () => Promise<T>,
    maxAttempts: number = 3,
    baseDelay: number = 1000
  ): Promise<T> => {
    let lastError: Error | undefined;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error as Error;
        if (attempt === maxAttempts) {
          throw lastError;
        }
        const delay = baseDelay * Math.pow(2, attempt - 1);
        await global.testUtils.wait(delay);
      }
    }

    throw lastError!;
  },

  generateTestMnemonic: (): string =>
    'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',

  validateWalletResult: (result: unknown): boolean => {
    if (!result || typeof result !== 'object') {
      return false;
    }
    const r = result as Record<string, unknown>;
    if (r.success === undefined) {
      return false;
    }
    if (r.success === false) {
      return true;
    }
    const data = r.data as Record<string, unknown> | undefined;
    return !!(
      data?.addresses &&
      Array.isArray(data.addresses) &&
      data.addresses.length > 0
    );
  },
};

const originalConsoleLog = console.log;
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

if (process.env['CI']) {
  console.log = mock(() => {}) as typeof console.log;
  console.error = mock(() => {}) as typeof console.error;
  console.warn = mock(() => {}) as typeof console.warn;
}

process.env['NODE_ENV'] = 'test';
process.env['TEST_TIMEOUT'] = '60000';

afterAll(() => {
  if (process.env['CI']) {
    console.log = originalConsoleLog;
    console.error = originalConsoleError;
    console.warn = originalConsoleWarn;
  }
});

export const testConfig = global.testConfig;
export const testUtils = global.testUtils;
