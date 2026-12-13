/**
 * Integration tests for SDK functionality and API contracts
 */

import { CryptoWalletSDK, ChainConfigSDK, SDK_VERSION } from '../../src/sdk/index.js';
import { join } from 'path';

describe('SDK Integration Tests', () => {
  let walletSDK: CryptoWalletSDK;
  let chainSDK: ChainConfigSDK;

  beforeEach(() => {
    // Use test chains directory
    const testChainsDir = join(process.cwd(), 'src/chains');
    
    walletSDK = new CryptoWalletSDK({ 
      chainsDir: testChainsDir,
      defaultThreads: 1 
    });
    
    chainSDK = new ChainConfigSDK({ 
      chainsDir: testChainsDir 
    });
  });

  afterEach(async () => {
    await walletSDK.shutdown();
  });

  describe('SDK Initialization', () => {
    it('should initialize both SDKs successfully', async () => {
      const walletInit = await walletSDK.initialize();
      const chainInit = await chainSDK.initialize();

      expect(walletInit.success).toBe(true);
      expect(walletInit.chainsLoaded).toBeGreaterThan(0);
      expect(chainInit).toBe(true);
    });

    it('should provide version information', () => {
      expect(walletSDK.getVersion()).toBe(SDK_VERSION);
    });
  });

  describe('Chain Configuration API', () => {
    beforeEach(async () => {
      await chainSDK.initialize();
    });

    it('should get all supported chains', async () => {
      const response = await chainSDK.getAllChains();

      expect(response.success).toBe(true);
      expect(response.data).toBeDefined();
      expect(Array.isArray(response.data)).toBe(true);
      expect(response.data!.length).toBeGreaterThan(0);
      expect(response.metadata?.version).toBe(SDK_VERSION);

      // Check structure of first chain
      const firstChain = response.data![0];
      expect(firstChain).toHaveProperty('id');
      expect(firstChain).toHaveProperty('title');
      expect(firstChain).toHaveProperty('availableFormats');
      expect(firstChain).toHaveProperty('supportedFeatures');
      expect(Array.isArray(firstChain.availableFormats)).toBe(true);
      expect(Array.isArray(firstChain.supportedFeatures)).toBe(true);
    });

    it('should get specific chain information', async () => {
      // First get available chains
      const allChains = await chainSDK.getAllChains();
      expect(allChains.success).toBe(true);
      
      const firstChainId = allChains.data![0].id;
      const response = await chainSDK.getChain(firstChainId);

      expect(response.success).toBe(true);
      expect(response.data).toBeDefined();
      expect(response.data!.id).toBe(firstChainId);
      expect(response.data!.title).toBeDefined();
    });

    it('should validate chain support', async () => {
      const allChains = await chainSDK.getAllChains();
      const firstChainId = allChains.data![0].id;

      const isSupported = await chainSDK.validateChainSupport(firstChainId);
      const isNotSupported = await chainSDK.validateChainSupport('INVALID_CHAIN');

      expect(isSupported).toBe(true);
      expect(isNotSupported).toBe(false);
    });

    it('should search chains by criteria', async () => {
      const mnemonicChains = await chainSDK.searchChains({ supportsMnemonic: true });
      const testedChains = await chainSDK.searchChains({ tested: true });

      expect(Array.isArray(mnemonicChains)).toBe(true);
      expect(Array.isArray(testedChains)).toBe(true);
    });

    it('should group chains by network', async () => {
      const chainsByNetwork = await chainSDK.getChainsByNetwork();

      expect(typeof chainsByNetwork).toBe('object');
      expect(Object.keys(chainsByNetwork).length).toBeGreaterThan(0);
      
      // Each network should have an array of chain IDs
      Object.values(chainsByNetwork).forEach(chains => {
        expect(Array.isArray(chains)).toBe(true);
        expect(chains.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Wallet Generation API', () => {
    beforeEach(async () => {
      await walletSDK.initialize();
    });

    it('should generate wallet with minimal options', async () => {
      const chains = await walletSDK.getSupportedChains();
      const firstChain = chains[0];

      const response = await walletSDK.generateWallet({
        chain: firstChain
      });

      if (!response.success) {
        console.log('Wallet generation error:', response.error);
      }
      expect(response.success).toBe(true);
      expect(response.data).toBeDefined();
      expect(response.data!.addresses).toBeDefined();
      expect(Array.isArray(response.data!.addresses)).toBe(true);
      expect(response.data!.addresses.length).toBeGreaterThan(0);
      expect(response.metadata?.version).toBe(SDK_VERSION);

      // Check address structure
      const firstAddress = response.data!.addresses[0];
      expect(firstAddress).toHaveProperty('address');
      expect(firstAddress).toHaveProperty('privateKey');
      expect(typeof firstAddress.address).toBe('string');
      expect(typeof firstAddress.privateKey).toBe('string');
    });

    it('should generate wallet with mnemonic', async () => {
      const chains = await walletSDK.getSupportedChains();
      const firstChain = chains[0];

      const response = await walletSDK.generateWallet({
        chain: firstChain,
        mnemonic: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
      });

      expect(response.success).toBe(true);
      expect(response.data).toBeDefined();
      expect(response.data!.addresses.length).toBeGreaterThan(0);
    });

    it('derives the requested number of BTC addresses', async () => {
      const response = await walletSDK.generateWallet({ chain: 'BTC', count: 3 });
      expect(response.success).toBe(true);
      expect(response.data?.addresses).toHaveLength(3);
    });

    it('should handle invalid chain', async () => {
      const response = await walletSDK.generateWallet({
        chain: 'INVALID_CHAIN'
      });

      expect(response.success).toBe(false);
      expect(response.error).toBeDefined();
    });
  });

  describe('Mnemonic Operations', () => {
    beforeEach(async () => {
      await walletSDK.initialize();
    });

    it('should generate mnemonic with default length', async () => {
      const mnemonic = await walletSDK.generateMnemonic();

      expect(typeof mnemonic).toBe('string');
      const words = mnemonic.split(' ');
      expect(words.length).toBe(12);
    });

    it('should generate mnemonic with specified length', async () => {
      const mnemonic = await walletSDK.generateMnemonic({ length: 24 });

      expect(typeof mnemonic).toBe('string');
      const words = mnemonic.split(' ');
      expect(words.length).toBe(24);
    });

    it('should validate mnemonic', async () => {
      const mnemonic = await walletSDK.generateMnemonic();
      const chains = await walletSDK.getSupportedChains();
      const firstChain = chains[0];

      const response = await walletSDK.validateMnemonic(mnemonic, { chain: firstChain });

      expect(response.success).toBe(true);
      expect(typeof response.data).toBe('boolean');
      expect(response.details).toBeDefined();
      expect(response.details!.wordCount).toBe(12);
      expect(response.details!.validWordCount).toBe(true);
    });

    it('should validate invalid mnemonic', async () => {
      const response = await walletSDK.validateMnemonic('invalid mnemonic phrase');

      expect(response.success).toBe(true);
      expect(response.data).toBe(false);
      expect(response.details!.wordCount).toBe(3);
      expect(response.details!.validWordCount).toBe(false);
    });
  });

  describe('Chain Information API', () => {
    beforeEach(async () => {
      await walletSDK.initialize();
    });

    it('should get supported chains', async () => {
      const chains = await walletSDK.getSupportedChains();

      expect(Array.isArray(chains)).toBe(true);
      expect(chains.length).toBeGreaterThan(0);
      chains.forEach(chain => {
        expect(typeof chain).toBe('string');
      });
    });

    it('should get chain information', async () => {
      const chains = await walletSDK.getSupportedChains();
      const firstChain = chains[0];

      const chainInfo = await walletSDK.getChainInfo(firstChain);

      expect(chainInfo).toBeDefined();
      expect(chainInfo.title).toBeDefined();
      expect(typeof chainInfo.title).toBe('string');
    });

    it('should check chain support', async () => {
      const chains = await walletSDK.getSupportedChains();
      const firstChain = chains[0];

      const isSupported = await walletSDK.isChainSupported(firstChain);
      const isNotSupported = await walletSDK.isChainSupported('INVALID_CHAIN');

      expect(isSupported).toBe(true);
      expect(isNotSupported).toBe(false);
    });

    it('should get available formats', async () => {
      const chains = await walletSDK.getSupportedChains();
      const firstChain = chains[0];

      const formats = await walletSDK.getAvailableFormats(firstChain);

      expect(Array.isArray(formats)).toBe(true);
      formats.forEach(format => {
        expect(typeof format).toBe('string');
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle uninitialized SDK gracefully', async () => {
      const uninitializedSDK = new CryptoWalletSDK();

      const response = await uninitializedSDK.generateWallet({
        chain: 'BTC'
      });

      expect(response.success).toBe(false);
      expect(response.error).toContain('not initialized');
    });

    it('should provide consistent error response format', async () => {
      await walletSDK.initialize();

      const response = await walletSDK.generateWallet({
        chain: 'INVALID_CHAIN'
      });

      expect(response).toHaveProperty('success');
      expect(response).toHaveProperty('error');
      expect(response).toHaveProperty('metadata');
      expect(response.success).toBe(false);
      expect(typeof response.error).toBe('string');
      expect(response.metadata?.version).toBe(SDK_VERSION);
    });
  });

  describe('SDK Lifecycle', () => {
    it('should initialize and shutdown properly', async () => {
      const sdk = new CryptoWalletSDK();
      
      expect(sdk.isInitialized()).toBe(false);
      
      const initResult = await sdk.initialize();
      expect(initResult.success).toBe(true);
      expect(sdk.isInitialized()).toBe(true);
      
      await sdk.shutdown();
      expect(sdk.isInitialized()).toBe(false);
    });

    it('should handle multiple initializations', async () => {
      const sdk = new CryptoWalletSDK();
      
      const init1 = await sdk.initialize();
      const init2 = await sdk.initialize();
      
      expect(init1.success).toBe(true);
      expect(init2.success).toBe(true);
      
      await sdk.shutdown();
    });
  });
});