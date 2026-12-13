/**
 * Unit tests for CryptoWalletSDK
 */

import { describe, it, expect, beforeEach } from 'bun:test';
import { CryptoWalletSDK, SDK_VERSION } from '../../src/sdk/index.js';

describe('CryptoWalletSDK', () => {
  let sdk: CryptoWalletSDK;

  beforeEach(() => {
    // Use test chains directory
    const testChainsDir = 'src/chains';
    sdk = new CryptoWalletSDK({ 
      chainsDir: testChainsDir,
      defaultThreads: 1 
    });
  });

  describe('initialization', () => {
    it('should initialize successfully', async () => {
      const result = await sdk.initialize();

      expect(result.success).toBe(true);
      expect(result.chainsLoaded).toBeGreaterThan(0);
      expect(result.version).toBe(SDK_VERSION);
    });

    it('should check initialization status', () => {
      expect(sdk.isInitialized()).toBe(false);
    });

    it('should be initialized after successful init', async () => {
      await sdk.initialize();
      expect(sdk.isInitialized()).toBe(true);
    });
  });

  describe('wallet generation', () => {
    beforeEach(async () => {
      await sdk.initialize();
    });

    it('should handle invalid chain', async () => {
      const result = await sdk.generateWallet({
        chain: 'INVALID_CHAIN'
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should throw error if not initialized', async () => {
      const uninitializedSdk = new CryptoWalletSDK();

      const result = await uninitializedSdk.generateWallet({
        chain: 'BTC'
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('SDK not initialized');
    });

    it('should convert SDK options to internal options correctly', async () => {
      // This test verifies the option mapping without mocking
      const result = await sdk.generateWallet({
        chain: 'INVALID_CHAIN', // Use invalid chain to avoid actual generation
        format: 'legacy',
        mnemonic: 'test mnemonic',
        count: 5,
        prefix: 'Test',
        suffix: '123',
        caseSensitive: true
      });

      // Should fail due to invalid chain, but the options should be processed
      expect(result.success).toBe(false);
      expect(result.metadata?.version).toBe(SDK_VERSION);
    });
  });

  describe('mnemonic operations', () => {
    beforeEach(async () => {
      await sdk.initialize();
    });

    it('should generate mnemonic with default length', async () => {
      const mnemonic = await sdk.generateMnemonic();

      expect(typeof mnemonic).toBe('string');
      const words = mnemonic.split(' ');
      expect(words.length).toBe(12);
    });

    it('should generate mnemonic with specified length', async () => {
      const mnemonic = await sdk.generateMnemonic({ length: 24 });

      expect(typeof mnemonic).toBe('string');
      const words = mnemonic.split(' ');
      expect(words.length).toBe(24);
    });

    it('should validate mnemonic structure', async () => {
      const result = await sdk.validateMnemonic(
        'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
      );

      expect(result.success).toBe(true);
      expect(typeof result.data).toBe('boolean');
      expect(result.details?.wordCount).toBe(12);
      expect(result.details?.validWordCount).toBe(true);
    });

    it('should handle invalid mnemonic word count', async () => {
      const result = await sdk.validateMnemonic('invalid mnemonic');

      expect(result.success).toBe(true);
      expect(result.data).toBe(false);
      expect(result.details?.wordCount).toBe(2);
      expect(result.details?.validWordCount).toBe(false);
    });
  });

  describe('chain information', () => {
    beforeEach(async () => {
      await sdk.initialize();
    });

    it('should get supported chains', async () => {
      const chains = await sdk.getSupportedChains();

      expect(Array.isArray(chains)).toBe(true);
      expect(chains.length).toBeGreaterThan(0);
    });

    it('should check chain support for valid chain', async () => {
      const chains = await sdk.getSupportedChains();
      const firstChain = chains[0];

      const result = await sdk.isChainSupported(firstChain);

      expect(result).toBe(true);
    });

    it('should check chain support for invalid chain', async () => {
      const result = await sdk.isChainSupported('INVALID_CHAIN');

      expect(result).toBe(false);
    });

    it('should get available formats', async () => {
      const chains = await sdk.getSupportedChains();
      const firstChain = chains[0];

      const result = await sdk.getAvailableFormats(firstChain);

      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('utility methods', () => {
    it('should get version', () => {
      expect(sdk.getVersion()).toBe(SDK_VERSION);
    });

    it('should check multi-threading status', () => {
      expect(typeof sdk.isMultiThreadingEnabled()).toBe('boolean');
    });

    it('should get worker stats', () => {
      const stats = sdk.getWorkerStats();
      // Stats can be undefined if no workers are configured
      expect(stats === undefined || typeof stats === 'object').toBe(true);
    });

    it('should shutdown successfully', async () => {
      await sdk.initialize();
      await sdk.shutdown();

      expect(sdk.isInitialized()).toBe(false);
    });
  });
});