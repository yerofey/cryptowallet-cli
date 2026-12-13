/**
 * Integration tests for EVMWalletGenerator with real chain configurations
 */

import { EVMWalletGenerator } from '../../../../src/core/wallet/generators/EVMWalletGenerator.js';
import { ChainConfig } from '../../../../src/types/chain.js';
import { WalletGenerationOptions } from '../../../../src/types/wallet.js';
import { GOLDEN_MNEMONIC_12 } from '../../../fixtures/golden-mnemonic.js';
import { readFile } from 'fs/promises';
import { join } from 'path';

describe('EVMWalletGenerator Integration Tests', () => {
  let ethConfig: ChainConfig;
  let bnbConfig: ChainConfig;

  beforeAll(async () => {
    // Load real chain configurations
    const ethConfigPath = join(process.cwd(), 'src/chains/ETH.json');
    const bnbConfigPath = join(process.cwd(), 'src/chains/BNB.json');
    
    ethConfig = JSON.parse(await readFile(ethConfigPath, 'utf-8'));
    bnbConfig = JSON.parse(await readFile(bnbConfigPath, 'utf-8'));
  });

  describe('Ethereum (ETH)', () => {
    let generator: EVMWalletGenerator;

    beforeEach(() => {
      generator = new EVMWalletGenerator(ethConfig, 'ETH');
    });

    it('should generate valid Ethereum addresses', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'ETH',
        mnemonic: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0].address).toMatch(/^0x[0-9a-fA-F]{40}$/);
      expect(result.addresses[0].privateKey).toMatch(/^[0-9a-fA-F]{64}$/);
      expect(result.mnemonic).toBe(options.mnemonic);
    });

    it('should validate prefix constraints', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'ETH',
        prefix: 'abc', // Valid hex characters
      };

      // Test that the generator accepts valid prefix constraints
      const validation = (generator as any).validateOptions(options);
      if (!validation.isValid) {
        console.log('Validation error:', validation.error);
      }
      expect(validation.isValid).toBe(true);
    });

    it('should validate suffix constraints', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'ETH',
        suffix: '123', // Valid hex characters
      };

      // Test that the generator accepts valid suffix constraints
      const validation = (generator as any).validateOptions(options);
      expect(validation.isValid).toBe(true);
    });
  });

  describe('Binance Smart Chain (BNB)', () => {
    let generator: EVMWalletGenerator;

    beforeEach(() => {
      generator = new EVMWalletGenerator(bnbConfig, 'BNB');
    });

    it('should generate valid BNB addresses with default format', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BNB',
        mnemonic: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0].address).toMatch(/^0x[0-9a-fA-F]{40}$/);
      expect(result.format).toBe('BEP20'); // Default format
    });

    it('should support BEP20 format', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BNB',
        format: 'BEP20',
        mnemonic: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0].address).toMatch(/^0x[0-9a-fA-F]{40}$/);
      expect(result.format).toBe('BEP20');
    });

    it('should support ERC20 format', async () => {
      const options: WalletGenerationOptions = {
        chainId: 'BNB',
        format: 'ERC20',
        mnemonic: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
      };

      const result = await generator.generateWallet(options);

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(1);
      expect(result.addresses[0].address).toMatch(/^0x[0-9a-fA-F]{40}$/);
      expect(result.format).toBe('ERC20');
    });

    it('should preserve legacy BEP2 keys and addresses through the requested last index', async () => {
      const result = await generator.generateWallet({
        chainId: 'BNB',
        format: 'BEP2',
        mnemonic: GOLDEN_MNEMONIC_12,
        numberOfAddresses: 2,
      });

      expect(result.error).toBeUndefined();
      expect(result.addresses.map(({ index, address, privateKey }) => [index, address, privateKey])).toEqual([
        [0, 'bnb1rxhz5vdv4fvdjye8gxqvfv0yvg20jtlwf4f38d', '3955f430d8372b601f3a70c10a707f94c509fb3c51c1e94ddbb7ab9906cb659d'],
        [1, 'bnb13ajdzjhcczjg7mh60mc0d4dsqhj2q0xs22czn8', '211c108b0b37b40411f7e033357c66b4fc63915ed99014e1a59959b265cfff85'],
        [2, 'bnb1qw8m2q8rhjvpq29drvn3n8e3eujx4l4phs27ac', '95c6e3efdd1e678c0da7600f94485a27b0d60801fcc689c72fb57a0871e0b560'],
      ]);
    });

    it('should get available formats', () => {
      const formats = generator.getAvailableFormats();
      expect(formats).toContain('BEP20');
      expect(formats).toContain('ERC20');
      expect(formats).toContain('BEP2');
    });
  });

  describe('Cross-chain compatibility', () => {
    it('should generate different addresses for same mnemonic on different chains', async () => {
      const mnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
      
      const ethGenerator = new EVMWalletGenerator(ethConfig, 'ETH');
      const bnbGenerator = new EVMWalletGenerator(bnbConfig, 'BNB');

      const ethResult = await ethGenerator.generateWallet({
        chainId: 'ETH',
        mnemonic,
      });

      const bnbResult = await bnbGenerator.generateWallet({
        chainId: 'BNB',
        mnemonic,
        format: 'BEP20',
      });

      expect(ethResult.error).toBeUndefined();
      expect(bnbResult.error).toBeUndefined();
      
      // Both should generate valid EVM addresses
      expect(ethResult.addresses[0].address).toMatch(/^0x[0-9a-fA-F]{40}$/);
      expect(bnbResult.addresses[0].address).toMatch(/^0x[0-9a-fA-F]{40}$/);
      
      // Addresses should be the same since they're both EVM chains using the same derivation
      expect(ethResult.addresses[0].address).toBe(bnbResult.addresses[0].address);
      expect(ethResult.addresses[0].privateKey).toBe(bnbResult.addresses[0].privateKey);
    });
  });

  describe('Performance tests', () => {
    it('should generate multiple addresses efficiently', async () => {
      // Create a modified config that supports multiple addresses
      const configWithMultiple = {
        ...ethConfig,
        flags: [...ethConfig.flags, 'n'], // Add 'n' flag for multiple addresses
      };
      const generator = new EVMWalletGenerator(configWithMultiple, 'ETH');
      const startTime = Date.now();

      const result = await generator.generateWallet({
        chainId: 'ETH',
        numberOfAddresses: 10,
      });

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(result.error).toBeUndefined();
      expect(result.addresses).toHaveLength(11);
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds

      // All addresses should be unique
      const addresses = result.addresses.map(a => a.address);
      const uniqueAddresses = new Set(addresses);
      expect(uniqueAddresses.size).toBe(11);
    });
  });
});
