/**
 * Basic test to verify bun:test and TypeScript setup
 */

describe('TypeScript Infrastructure Setup', () => {
  it('should run TypeScript tests', () => {
    expect(true).toBe(true);
  });

  it('should support ES modules', () => {
    const testModule = { version: '2.0.0' };
    expect(testModule.version).toBe('2.0.0');
  });

  it('should have Node.js environment available', () => {
    expect(process.env).toBeDefined();
    expect(process.version).toMatch(/^v\d+\.\d+\.\d+/);
  });
});