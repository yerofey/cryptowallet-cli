/**
 * Unit tests for ChainConfigSDK
 */

import { describe, it, expect, beforeEach } from 'bun:test';
import { ChainConfigSDK, SDK_VERSION } from '../../src/sdk/index.js';

describe('ChainConfigSDK', () => {
  let sdk: ChainConfigSDK;

  beforeEach(() => {
    // Use test chains directory
    const testChainsDir = 'src/chains';
    sdk = new ChainConfigSDK({ chainsDir: testChainsDir });
  });

  describe('initialization', () => {
    it('should initialize successfully', async () => {
      const result = await sdk.initialize();

      expect(result).toBe(true);
    });

    it('should check initialization status', () => {
      expect(sdk.isInitialized()).toBe(false);
    });

    it('should be initialized after successful init', async () => {
      await sdk.initialize();
      expect(sdk.isInitialized()).toBe(true);
    });
  });

  describe('getAllChains', () => {
    beforeEach(async () => {
      await sdk.initialize();
    });

    it('should get all chains successfully', async () => {
      const result = await sdk.getAllChains();

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(Array.isArray(result.data)).toBe(true);
      expect(result.data!.length).toBeGreaterThan(0);
      expect(result.metadata?.version).toBe(SDK_VERSION);

      // Check structure of first chain
      const firstChain = result.data![0];
      expect(firstChain).toHaveProperty('id');
      expect(firstChain).toHaveProperty('title');
      expect(firstChain).toHaveProperty('availableFormats');
      expect(firstChain).toHaveProperty('supportedFeatures');
      expect(Array.isArray(firstChain.availableFormats)).toBe(true);
      expect(Array.isArray(firstChain.supportedFeatures)).toBe(true);
    });
  });

  describe('getChain', () => {
    beforeEach(async () => {
      await sdk.initialize();
    });

    it('should get specific chain successfully', async () => {
      // Get available chains first
      const allChains = await sdk.getAllChains();
      expect(allChains.success).toBe(true);
      
      const firstChainId = allChains.data![0].id;
      const result = await sdk.getChain(firstChainId);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data!.id).toBe(firstChainId);
      expect(result.data!.title).toBeDefined();
    });

    it('should handle chain loading failure', async () => {
      const result = await sdk.getChain('INVALID_CHAIN');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Failed to load chain INVALID_CHAIN');
    });
  });

  describe('basic functionality', () => {
    beforeEach(async () => {
      await sdk.initialize();
    });

    it('should get supported formats', async () => {
      const allChains = await sdk.getAllChains();
      const firstChainId = allChains.data![0].id;

      const result = await sdk.getSupportedFormats(firstChainId);

      expect(Array.isArray(result)).toBe(true);
    });

    it('should validate chain support', async () => {
      const allChains = await sdk.getAllChains();
      const firstChainId = allChains.data![0].id;

      const result = await sdk.validateChainSupport(firstChainId);

      expect(result).toBe(true);
    });

    it('should validate unsupported chain', async () => {
      const result = await sdk.validateChainSupport('INVALID_CHAIN');

      expect(result).toBe(false);
    });

    it('should get chain with format resolution', async () => {
      const allChains = await sdk.getAllChains();
      const firstChainId = allChains.data![0].id;

      const result = await sdk.getChainWithFormat(firstChainId);

      expect(result).toBeDefined();
      expect(result.title).toBeDefined();
    });
  });

  describe('search and grouping', () => {
    beforeEach(async () => {
      await sdk.initialize();
    });

    it('should search chains by mnemonic support', async () => {
      const result = await sdk.searchChains({ supportsMnemonic: true });

      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
    });

    it('should search chains by tested status', async () => {
      const result = await sdk.searchChains({ tested: true });

      expect(Array.isArray(result)).toBe(true);
    });

    it('should group chains by network', async () => {
      const result = await sdk.getChainsByNetwork();

      expect(typeof result).toBe('object');
      expect(Object.keys(result).length).toBeGreaterThan(0);
      
      // Each network should have an array of chain IDs
      Object.values(result).forEach(chains => {
        expect(Array.isArray(chains)).toBe(true);
        expect(chains.length).toBeGreaterThan(0);
      });
    });
  });

  describe('utility methods', () => {
    it('should clear cache', () => {
      sdk.clearCache();
      // Cache clearing should not throw
      expect(true).toBe(true);
    });

    it('should throw error if not initialized', async () => {
      const uninitializedSdk = new ChainConfigSDK();

      const result = await uninitializedSdk.getAllChains();
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('not initialized');
    });
  });

  describe('feature extraction', () => {
    beforeEach(async () => {
      await sdk.initialize();
    });

    it('should extract features from real chains', async () => {
      const allChains = await sdk.getAllChains();
      expect(allChains.success).toBe(true);

      const firstChain = allChains.data![0];
      expect(Array.isArray(firstChain.supportedFeatures)).toBe(true);
      
      // Should have at least some features
      expect(firstChain.supportedFeatures.length).toBeGreaterThan(0);
      
      // Features should be valid strings
      firstChain.supportedFeatures.forEach(feature => {
        expect(typeof feature).toBe('string');
        expect(['mnemonic', 'multiple-addresses', 'prefix-search', 'suffix-search', 'format-selection', 'geek-mode'].includes(feature)).toBe(true);
      });
    });
  });
});