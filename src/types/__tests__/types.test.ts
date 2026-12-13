/**
 * Type definition tests
 * These tests verify that all TypeScript interfaces work correctly together
 */

import {
  ChainConfig,
  WalletResult,
  WalletAddress,
  WalletGenerationOptions,
  CliOptions,
  SDKWalletOptions,
  ChainNotSupportedError,
  InvalidMnemonicError,
  TypeGuards,
  ChainConfigValidator,
  WorkerMessage,
  BaseWalletGenerator,
} from '../index.js';

describe('Type Definitions', () => {
  describe('ChainConfig', () => {
    it('should accept valid chain configuration', () => {
      const config: ChainConfig = {
        title: 'Bitcoin',
        startsWith: 'bc1q|1|3|bc1p',
        prefixTest: '[0-9a-zA-Z]',
        flags: ['m', 'n', 'p', 's', 'f', 'g'],
        defaultFormat: 'bech32',
        formats: {
          bech32: {
            format: 'bech32',
            startsWith: 'bc1q',
            purpose: 84,
          },
        },
      };

      expect(TypeGuards.isChainConfig(config)).toBe(true);
    });

    it('should validate chain configuration', () => {
      const validConfig = {
        title: 'Test Chain',
        startsWith: '0x',
        prefixTest: '[0-9a-fA-F]',
        flags: ['m', 'p'],
      };

      const result = ChainConfigValidator.validate(validConfig);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe('WalletResult', () => {
    it('should accept valid wallet result', () => {
      const address: WalletAddress = {
        index: 0,
        address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        privateKey: 'KwDiBf89QgGbjEhKnhXJuH7LrciVrZi3qYjgd9M7rFU73sVHnoWn',
      };

      const result: WalletResult = {
        addresses: [address],
        mnemonic: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
      };

      expect(TypeGuards.isWalletResult(result)).toBe(true);
    });
  });

  describe('WalletGenerationOptions', () => {
    it('should accept valid generation options', () => {
      const options: WalletGenerationOptions = {
        chainId: 'BTC',
        format: 'bech32',
        numberOfAddresses: 1,
        prefix: 'test',
        prefixIsCaseSensitive: false,
      };

      expect(TypeGuards.isWalletGenerationOptions(options)).toBe(true);
    });
  });

  describe('CliOptions', () => {
    it('should accept valid CLI options', () => {
      const options: CliOptions = {
        chain: 'BTC',
        format: 'bech32',
        number: 5,
        prefix: 'test',
        geek: true,
        qr: false,
      };

      expect(TypeGuards.isCliOptions(options)).toBe(true);
    });
  });

  describe('SDKWalletOptions', () => {
    it('should accept valid SDK options', () => {
      const options: SDKWalletOptions = {
        chain: 'ETH',
        count: 3,
        mnemonic: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
        caseSensitive: true,
      };

      expect(options.chain).toBe('ETH');
      expect(options.count).toBe(3);
    });
  });

  describe('Error Classes', () => {
    it('should create proper error instances', () => {
      const chainError = new ChainNotSupportedError('INVALID');
      expect(chainError.code).toBe('CHAIN_NOT_SUPPORTED');
      expect(chainError.message).toContain('INVALID');

      const mnemonicError = new InvalidMnemonicError('too short');
      expect(mnemonicError.code).toBe('INVALID_MNEMONIC');
      expect(mnemonicError.message).toContain('too short');
    });
  });

  describe('Worker Messages', () => {
    it('should accept valid worker messages', () => {
      const message: WorkerMessage = {
        type: 'generate',
        id: 'test-123',
        workerId: 1,
        timestamp: Date.now(),
        options: {
          chainId: 'BTC',
        },
      };

      expect(message.type).toBe('generate');
      expect(message.workerId).toBe(1);
    });
  });

  describe('Type Guards', () => {
    it('should correctly identify supported chains', () => {
      expect(TypeGuards.isSupportedChain('BTC')).toBe(true);
      expect(TypeGuards.isSupportedChain('ETH')).toBe(true);
      expect(TypeGuards.isSupportedChain('INVALID')).toBe(false);
    });

    it('should correctly identify mnemonic lengths', () => {
      expect(TypeGuards.isMnemonicLength(12)).toBe(true);
      expect(TypeGuards.isMnemonicLength(24)).toBe(true);
      expect(TypeGuards.isMnemonicLength(13)).toBe(false);
    });
  });
});

// Mock implementation for testing BaseWalletGenerator
class TestWalletGenerator extends BaseWalletGenerator {
  public readonly chainId = 'TEST';

  async generateWallet(): Promise<WalletResult> {
    return { addresses: [{ index: 0, ...await this.generateAddress() }] };
  }

  protected async generateAddress(): Promise<Omit<WalletAddress, 'index'>> {
    return { address: 'test-address', privateKey: 'test-private-key' };
  }

  override validateMnemonic(mnemonic: string): boolean {
    return mnemonic.split(' ').length === 12;
  }

  getSupportedFeatures(): string[] {
    return ['m', 'n', 'p', 's'];
  }
}

describe('BaseWalletGenerator', () => {
  it('should work with concrete implementation', () => {
    const config: ChainConfig = {
      title: 'Test Chain',
      startsWith: 'test',
      prefixTest: '[a-z]',
      flags: ['m', 'n', 'p', 's'],
    };

    const generator = new TestWalletGenerator(config);
    expect(generator.chainId).toBe('TEST');
    expect(generator.getSupportedFeatures()).toContain('m');
    expect(generator.validateMnemonic('abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about')).toBe(true);
  });
});
