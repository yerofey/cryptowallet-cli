/**
 * bun:test globals for TypeScript (IDE + tsc -p tsconfig.test.json)
 */
import type * as BunTest from 'bun:test';

declare global {
  const describe: typeof BunTest.describe;
  const it: typeof BunTest.it;
  const test: typeof BunTest.test;
  const expect: typeof BunTest.expect;
  const beforeEach: typeof BunTest.beforeEach;
  const afterEach: typeof BunTest.afterEach;
  const beforeAll: typeof BunTest.beforeAll;
  const afterAll: typeof BunTest.afterAll;
  const jest: typeof BunTest.jest;
  const mock: typeof BunTest.mock;
  const spyOn: typeof BunTest.spyOn;
}

export {};
