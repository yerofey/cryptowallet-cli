/**
 * Comprehensive output display tests for GenerateWalletCommand
 * Tests the complete CLI output flow with various scenarios
 */

import os from 'node:os';
import { GenerateWalletCommand } from '../../../src/cli/commands/GenerateWalletCommand.js';
import type { ParsedCliOptions } from '../../../src/types/cli.js';
import type { WalletResult } from '../../../src/types/wallet.js';
import type { ChainConfig } from '../../../src/types/chain.js';
import {
  createMockWalletService,
  createMockChainService,
  createMockOutputService,
  setupDefaultCommandMocks,
} from '../../helpers/command-mocks.js';

const mockWalletService = createMockWalletService();
const mockChainService = createMockChainService();
const mockOutputService = createMockOutputService();

// Mock console methods to capture output
const mockConsoleLog = jest.fn();
const mockConsoleError = jest.fn();
const originalConsoleLog = console.log;
const originalConsoleError = console.error;

describe('GenerateWalletCommand Output Display Tests', () => {
  let command: GenerateWalletCommand;
  let consoleOutput: string[];
  let consoleErrorOutput: string[];

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    
    // Setup console capture
    consoleOutput = [];
    consoleErrorOutput = [];
    console.log = mockConsoleLog.mockImplementation((message: string) => {
      consoleOutput.push(message);
    });
    console.error = mockConsoleError.mockImplementation((message: string) => {
      consoleErrorOutput.push(message);
    });
    
    setupDefaultCommandMocks(mockWalletService, mockChainService, mockOutputService);
    command = new GenerateWalletCommand(mockWalletService, mockChainService, mockOutputService);
  });

  afterEach(() => {
    // Restore console methods
    console.log = originalConsoleLog;
    console.error = originalConsoleError;
  });

  // Helper function to create test options
  const createTestOptions = (overrides: Partial<ParsedCliOptions> = {}): ParsedCliOptions => ({
    chain: 'BTC',
    filename: '',
    format: 'bech32',
    geek: false,
    mnemonic: '',
    number: 1,
    prefix: '',
    prefixIsCaseSensitive: false,
    suffix: '',
    suffixIsCaseSensitive: false,
    qr: false,
    copy: false,
    threads: undefined,
    ...overrides
  });

  // Helper function to create mock wallet result
  const createMockWalletResult = (chainId: string = 'BTC'): WalletResult => ({
    addresses: [
      {
        index: 0,
        address: chainId === 'BTC' ? 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh' : '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
        privateKey: chainId === 'BTC' ? 'L1aW4aubDFB7yfras2S1mN3bqg9nwySY8nkoLmJebSLD5BWv3ENZ' : '0x8da4ef21b864d2cc526dbdb2a120bd2874c36c9d0a1fb7f8c63d7f7a8b41de8f',
        publicKey: '0279BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798',
        show: true
      }
    ],
    format: chainId === 'BTC' ? 'bech32' : undefined,
    mnemonic: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
    tested: true,
    beta: false
  });

  // Helper function to create mock chain config
  const createMockChainConfig = (chainId: string = 'BTC'): ChainConfig => {
    const configs: Record<string, ChainConfig> = {
      BTC: {
        title: 'Bitcoin',
        startsWith: 'bc1q',
        prefixTest: '[0-9a-z]',
        flags: ['m', 'n', 'p', 's', 'f', 'g'],
        apps: ['trustwallet', 'electrum'],
        formats: {
          bech32: { format: 'bech32', startsWith: 'bc1q', path: "m/84'/0", purpose: 84 },
          legacy: { format: 'legacy', startsWith: '1', path: "m/44'/0", purpose: 44 }
        }
      },
      ETH: {
        title: 'Ethereum',
        network: 'EVM',
        startsWith: '0x',
        prefixTest: '[0-9a-fA-F]',
        flags: ['m', 'p', 's'],
        apps: ['metamask', 'trustwallet', 'phantom']
      },
      SOL: {
        title: 'Solana',
        network: 'SVM',
        startsWith: '',
        prefixTest: '[1-9A-HJ-NP-Za-km-z]',
        flags: ['m'],
        apps: ['phantom', 'solflare']
      }
    };
    return configs[chainId] || configs.BTC;
  };

  describe('Complete Output Display Flow', () => {
    it('should display complete wallet information for Bitcoin', async () => {
      const options = createTestOptions({ chain: 'BTC' });
      const mockResult = createMockWalletResult('BTC');
      const mockConfig = createMockChainConfig('BTC');

      mockChainService.loadChainConfig.mockResolvedValue(mockConfig);
      mockWalletService.generateWallet.mockResolvedValue(mockResult);

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(mockOutputService.displayCompleteWalletInfo).toHaveBeenCalledWith(
        mockResult,
        expect.anything(),
        expect.objectContaining({
          showQR: false,
          format: 'bech32'
        })
      );
    });

    it('should display complete wallet information for Ethereum', async () => {
      const options = createTestOptions({ chain: 'ETH', format: '' });
      const mockResult = createMockWalletResult('ETH');
      const mockConfig = createMockChainConfig('ETH');

      mockChainService.resolveChainId.mockResolvedValue('ETH');
      mockChainService.loadChainConfig.mockResolvedValue(mockConfig);
      mockWalletService.generateWallet.mockResolvedValue(mockResult);

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(mockOutputService.displayCompleteWalletInfo).toHaveBeenCalledWith(
        mockResult,
        expect.anything(),
        expect.objectContaining({
          showQR: false
        })
      );
    });

    it('should display QR code when requested', async () => {
      const options = createTestOptions({ qr: true });
      const mockResult = createMockWalletResult('BTC');
      const mockConfig = createMockChainConfig('BTC');

      mockChainService.loadChainConfig.mockResolvedValue(mockConfig);
      mockWalletService.generateWallet.mockResolvedValue(mockResult);

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(mockOutputService.displayCompleteWalletInfo).toHaveBeenCalledWith(
        mockResult,
        expect.anything(),
        expect.objectContaining({
          showQR: true
        })
      );
    });

    it.each([[2, 2], [8, 4]] as const)(
      'displays the vanity thread count with %i CPUs and %i active threads',
      async (cpuCount, usedThreads) => {
        const options = createTestOptions({ prefix: 'test', threads: 4 });
        const cpu = { model: 'test', speed: 0, times: { user: 0, nice: 0, sys: 0, idle: 0, irq: 0 } };
        const mockCpus = jest.spyOn(os, 'cpus').mockReturnValue(Array.from({ length: cpuCount }, () => cpu));

        mockOutputService.shouldUseMultiThreading.mockReturnValue(true);
        mockChainService.loadChainConfig.mockResolvedValue(createMockChainConfig('BTC'));
        mockWalletService.generateWallet.mockResolvedValue(createMockWalletResult('BTC'));

        try {
          const result = await command.execute(options);

          expect(result.success).toBe(true);
          expect(mockOutputService.displayThreadInfo).toHaveBeenCalledWith(usedThreads, cpuCount);
        } finally {
          mockCpus.mockRestore();
        }
      }
    );

    it('should handle multiple addresses display', async () => {
      const options = createTestOptions({ number: 3 });
      const mockResult = {
        ...createMockWalletResult('BTC'),
        addresses: [
          {
            index: 0,
            address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
            privateKey: 'L1aW4aubDFB7yfras2S1mN3bqg9nwySY8nkoLmJebSLD5BWv3ENZ',
            show: true
          },
          {
            index: 1,
            address: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
            privateKey: 'L2aW4aubDFB7yfras2S1mN3bqg9nwySY8nkoLmJebSLD5BWv3ENZ',
            show: true
          },
          {
            index: 2,
            address: 'bc1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3qccfmv3',
            privateKey: 'L3aW4aubDFB7yfras2S1mN3bqg9nwySY8nkoLmJebSLD5BWv3ENZ',
            show: true
          }
        ]
      };
      const mockConfig = createMockChainConfig('BTC');

      mockChainService.loadChainConfig.mockResolvedValue(mockConfig);
      mockWalletService.generateWallet.mockResolvedValue(mockResult);

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(mockResult.addresses).toHaveLength(3);
      expect(mockOutputService.displayCompleteWalletInfo).toHaveBeenCalledWith(
        mockResult,
        expect.anything(),
        expect.any(Object)
      );
    });
  });

  describe('Case-Insensitive Chain Handling', () => {
    it('should handle lowercase chain names', async () => {
      const options = createTestOptions({ chain: 'btc' });
      const mockResult = createMockWalletResult('BTC');
      const mockConfig = createMockChainConfig('BTC');

      mockChainService.resolveChainId.mockResolvedValue('BTC');
      mockChainService.loadChainConfig.mockResolvedValue(mockConfig);
      mockWalletService.generateWallet.mockResolvedValue(mockResult);

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(mockChainService.resolveChainId).toHaveBeenCalledWith('btc');
      expect(mockWalletService.generateWallet).toHaveBeenCalledWith(
        expect.objectContaining({
          chainId: 'BTC'
        })
      );
    });

    it('should handle mixed case chain names', async () => {
      const options = createTestOptions({ chain: 'Eth' });
      const mockResult = createMockWalletResult('ETH');
      const mockConfig = createMockChainConfig('ETH');

      mockChainService.resolveChainId.mockResolvedValue('ETH');
      mockChainService.loadChainConfig.mockResolvedValue(mockConfig);
      mockWalletService.generateWallet.mockResolvedValue(mockResult);

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(mockChainService.resolveChainId).toHaveBeenCalledWith('Eth');
      expect(mockWalletService.generateWallet).toHaveBeenCalledWith(
        expect.objectContaining({
          chainId: 'ETH'
        })
      );
    });

    it('should handle chain aliases', async () => {
      const options = createTestOptions({ chain: 'bitcoin' });
      const mockResult = createMockWalletResult('BTC');
      const mockConfig = createMockChainConfig('BTC');

      mockChainService.resolveChainId.mockResolvedValue('BTC');
      mockChainService.loadChainConfig.mockResolvedValue(mockConfig);
      mockWalletService.generateWallet.mockResolvedValue(mockResult);

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(mockChainService.resolveChainId).toHaveBeenCalledWith('bitcoin');
      expect(mockWalletService.generateWallet).toHaveBeenCalledWith(
        expect.objectContaining({
          chainId: 'BTC'
        })
      );
    });
  });

  describe('Error Scenarios', () => {
    it('should display error for unsupported chain', async () => {
      const options = createTestOptions({ chain: 'INVALID' });

      mockChainService.resolveChainId.mockRejectedValue(new Error('Chain "INVALID" is not supported. Did you mean: BTC? Use --list to see all supported chains.'));

      const result = await command.execute(options);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Chain "INVALID" is not supported');
      expect(result.error).toContain('Did you mean: BTC?');
    });

    it('should display error for invalid mnemonic', async () => {
      const options = createTestOptions({ mnemonic: 'invalid mnemonic phrase' });

      mockWalletService.validateMnemonic.mockResolvedValue(false);

      const result = await command.execute(options);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid mnemonic phrase provided');
    });

    it('should display error for wallet generation failure', async () => {
      const options = createTestOptions();
      const mockConfig = createMockChainConfig('BTC');

      mockChainService.loadChainConfig.mockResolvedValue(mockConfig);
      mockWalletService.generateWallet.mockResolvedValue({
        addresses: [],
        error: 'Generation failed due to timeout'
      });

      const result = await command.execute(options);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Generation failed due to timeout');
    });

    it('should handle service exceptions gracefully', async () => {
      const options = createTestOptions();
      const mockConfig = createMockChainConfig('BTC');

      mockChainService.loadChainConfig.mockResolvedValue(mockConfig);
      mockWalletService.generateWallet.mockRejectedValue(new Error('Service unavailable'));

      const result = await command.execute(options);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Wallet generation failed: Service unavailable');
    });
  });

  describe('Output Format Consistency', () => {
    it('should maintain consistent output format for Bitcoin wallets', async () => {
      const options = createTestOptions({ chain: 'BTC', format: 'bech32' });
      const mockResult = createMockWalletResult('BTC');
      const mockConfig = createMockChainConfig('BTC');

      mockChainService.loadChainConfig.mockResolvedValue(mockConfig);
      mockWalletService.generateWallet.mockResolvedValue(mockResult);

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      
      // Verify the output service was called with correct parameters
      expect(mockOutputService.displayCompleteWalletInfo).toHaveBeenCalledWith(
        expect.objectContaining({
          addresses: expect.arrayContaining([
            expect.objectContaining({
              address: expect.stringMatching(/^bc1q[a-z0-9]+$/),
              privateKey: expect.stringMatching(/^[KL][1-9A-HJ-NP-Za-km-z]{50,51}$/)
            })
          ]),
          mnemonic: expect.stringMatching(/^[a-z\s]+$/),
          format: 'bech32'
        }),
        expect.objectContaining({
          title: 'Bitcoin',
          formats: expect.objectContaining({
            bech32: expect.any(Object),
            legacy: expect.any(Object)
          })
        }),
        expect.objectContaining({
          showQR: false,
          format: 'bech32'
        })
      );
    });

    it('should maintain consistent output format for Ethereum wallets', async () => {
      const options = createTestOptions({ chain: 'ETH', format: '' });
      const mockResult = createMockWalletResult('ETH');
      const mockConfig = createMockChainConfig('ETH');

      mockChainService.resolveChainId.mockResolvedValue('ETH');
      mockChainService.loadChainConfig.mockResolvedValue(mockConfig);
      mockWalletService.generateWallet.mockResolvedValue(mockResult);

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      
      // Verify the output service was called with correct parameters
      expect(mockOutputService.displayCompleteWalletInfo).toHaveBeenCalledWith(
        expect.objectContaining({
          addresses: expect.arrayContaining([
            expect.objectContaining({
              address: expect.stringMatching(/^0x[a-fA-F0-9]{40}$/),
              privateKey: expect.stringMatching(/^0x[a-fA-F0-9]{64}$/)
            })
          ]),
          mnemonic: expect.stringMatching(/^[a-z\s]+$/)
        }),
        expect.objectContaining({
          title: 'Ethereum',
          network: 'EVM'
        }),
        expect.any(Object)
      );
    });

    it('should handle different chain types consistently', async () => {
      const chainTests = [
        { chain: 'BTC', expectedTitle: 'Bitcoin' },
        { chain: 'ETH', expectedTitle: 'Ethereum' },
        { chain: 'SOL', expectedTitle: 'Solana' }
      ];

      for (const test of chainTests) {
        jest.clearAllMocks();
        
        const options = createTestOptions({ chain: test.chain, format: '' });
        const mockResult = createMockWalletResult(test.chain);
        const mockConfig = createMockChainConfig(test.chain);

        mockChainService.resolveChainId.mockResolvedValue(test.chain);
        mockChainService.loadChainConfig.mockResolvedValue(mockConfig);
        mockWalletService.generateWallet.mockResolvedValue(mockResult);

        const result = await command.execute(options);

        expect(result.success).toBe(true);
        expect(mockOutputService.displayCompleteWalletInfo).toHaveBeenCalledWith(
          expect.any(Object),
          expect.objectContaining({
            title: test.expectedTitle
          }),
          expect.any(Object)
        );
      }
    });
  });

  describe('CSV Export Integration', () => {
    it('should export to CSV when filename is provided', async () => {
      const options = createTestOptions({
        filename: 'test-output.csv',
        csv: true,
        output: 'csv',
      });
      mockOutputService.displayCompleteWalletInfo.mockReturnValue(true);
      const mockResult = createMockWalletResult('BTC');
      const mockConfig = createMockChainConfig('BTC');

      mockChainService.loadChainConfig.mockResolvedValue(mockConfig);
      mockWalletService.generateWallet.mockResolvedValue(mockResult);

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(mockOutputService.exportToCsvWithMasterMessage).toHaveBeenCalledWith(
        mockResult,
        'test-output.csv',
        true
      );
    });

    it('returns a failed command result if the export fails', async () => {
      mockChainService.loadChainConfig.mockResolvedValue(createMockChainConfig('BTC'));
      mockWalletService.generateWallet.mockResolvedValue(createMockWalletResult('BTC'));
      mockOutputService.exportToCsvWithMasterMessage.mockResolvedValue(false);

      const result = await command.execute(createTestOptions({
        filename: 'test-output.csv',
        csv: true,
        output: 'csv',
      }));

      expect(result).toEqual({ success: false, exitCode: 1, error: 'CSV export failed' });
      expect(mockOutputService.cleanup).toHaveBeenCalledTimes(1);
    });
  });

  describe('Clipboard Integration', () => {
    it('should copy to clipboard when copy flag is set', async () => {
      const options = createTestOptions({ copy: true });
      const mockResult = createMockWalletResult('BTC');
      const mockConfig = createMockChainConfig('BTC');

      mockChainService.loadChainConfig.mockResolvedValue(mockConfig);
      mockWalletService.generateWallet.mockResolvedValue(mockResult);

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(mockOutputService.displayCompleteWalletInfo).toHaveBeenCalledWith(
        mockResult,
        expect.anything(),
        expect.objectContaining({ copy: true })
      );
    });
  });

  describe('Geek Mode Display', () => {
    it('should pass geek mode flag to output service', async () => {
      const options = createTestOptions({ geek: true });
      const mockResult = createMockWalletResult('BTC');
      const mockConfig = createMockChainConfig('BTC');

      mockChainService.loadChainConfig.mockResolvedValue(mockConfig);
      mockWalletService.generateWallet.mockResolvedValue(mockResult);

      const result = await command.execute(options);

      expect(result.success).toBe(true);
      expect(mockOutputService.displayCompleteWalletInfo).toHaveBeenCalledWith(
        mockResult,
        expect.anything(),
        expect.objectContaining({
          showQR: false,
          geek: true,
        })
      );
    });
  });
});
