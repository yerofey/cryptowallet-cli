/**
 * Tests for ListChainsCommand
 */

import { ListChainsCommand } from '../../../src/cli/commands/ListChainsCommand.js';
import type { CommandResult, ParsedCliOptions } from '../../../src/types/cli.js';
import type { ChainConfig } from '../../../src/types/chain.js';
import type { GeneratorCapabilities } from '../../../src/types/generators.js';

import { createMockChainService, createMockWalletService } from '../../helpers/command-mocks.js';

const mockChainService = createMockChainService();
const mockWalletService = createMockWalletService();

function listedChains(result: Partial<CommandResult>): unknown[] {
  const chains = result.data?.['chains'];
  if (!Array.isArray(chains)) throw new Error('Expected output data to contain a chain list');
  return chains;
}

describe('ListChainsCommand', () => {
  let command: ListChainsCommand;
  let mockOptions: ParsedCliOptions;

  beforeEach(() => {
    command = new ListChainsCommand(mockChainService, mockWalletService);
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

    // Reset all mocks
    jest.clearAllMocks();
  });

  describe('getCommandName', () => {
    it('should return correct command name', () => {
      expect(command.getCommandName()).toBe('list');
    });
  });

  describe('getDescription', () => {
    it('should return correct description', () => {
      expect(command.getDescription()).toBe('List all supported blockchain networks');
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
    const mockChainConfig: ChainConfig = {
      title: 'Bitcoin',
      network: 'Bitcoin',
      startsWith: 'bc1|1|3',
      prefixTest: '[13bc]',
      flags: ['m', 'n', 'p', 's', 'f'],
      apps: ['Electrum', 'Bitcoin Core'],
      tested: true,
      beta: false,
    };

    const mockCapabilities: GeneratorCapabilities = {
      supportsMnemonic: true,
      supportsMultipleAddresses: true,
      supportsPrefix: true,
      supportsSuffix: true,
      supportsFormats: true,
      availableFormats: ['legacy', 'segwit', 'bech32'],
      maxAddresses: 1000,
      supportedMnemonicLengths: [12, 24],
    };

    beforeEach(() => {
      mockChainService.getAllSupportedChains.mockResolvedValue(['BTC', 'ETH', 'LTC']);
      mockChainService.loadChainConfig.mockResolvedValue(mockChainConfig);
      mockChainService.getAvailableFormats.mockResolvedValue(['legacy', 'segwit', 'bech32']);
      mockWalletService.getGeneratorCapabilities.mockResolvedValue(mockCapabilities);
    });

    it('should execute successfully with chains found', async () => {
      const result = await command['executeCommand'](mockOptions);

      expect(result.success).toBe(true);
      expect(result.message).toContain('Found 3 supported blockchain networks');
      expect(result.data).toHaveProperty('chains');
      expect(result.data).toHaveProperty('total', 3);
    });

    it('should handle no chains found', async () => {
      mockChainService.getAllSupportedChains.mockResolvedValue([]);

      const result = await command['executeCommand'](mockOptions);

      expect(result.success).toBe(true);
      expect(result.message).toBe('No supported chains found');
      expect(result.data).toEqual({ chains: [] });
    });

    it('should provide detailed information in geek mode', async () => {
      const geekOptions = { ...mockOptions, geek: true };

      const result = await command['executeCommand'](geekOptions);

      expect(result.success).toBe(true);
      expect(result.data).toHaveProperty('chains');
      expect(result.data).toHaveProperty('summary');
      expect(result.data?.['summary']).toHaveProperty('total');
      expect(result.data?.['summary']).toHaveProperty('tested');
      expect(result.data?.['summary']).toHaveProperty('beta');
      expect(result.data?.['summary']).toHaveProperty('withMultipleFormats');
    });

    it('should handle chain loading errors gracefully', async () => {
      mockChainService.loadChainConfig.mockRejectedValue(new Error('Config load error'));

      const result = await command['executeCommand'](mockOptions);

      expect(result.success).toBe(true);
      expect(listedChains(result)).toHaveLength(3);
      
      // Check that error chains have basic info (in simple mode, error is not shown)
      const chainWithError = listedChains(result)[0];
      expect(chainWithError).toHaveProperty('id', 'BTC');
      expect(chainWithError).toHaveProperty('status', 'beta'); // Error chains default to beta
    });

    it('should sort chains by title', async () => {
      mockChainService.getAllSupportedChains.mockResolvedValue(['ZEC', 'ADA', 'BTC']);
      
      // Mock different configs for sorting test
      mockChainService.loadChainConfig.mockImplementation((chainId: string) => {
        const configs = {
          ZEC: { ...mockChainConfig, title: 'Zcash' },
          ADA: { ...mockChainConfig, title: 'Cardano' },
          BTC: { ...mockChainConfig, title: 'Bitcoin' },
        };
        return Promise.resolve(configs[chainId as keyof typeof configs]);
      });

      const result = await command['executeCommand'](mockOptions);

      expect(result.success).toBe(true);
      expect(listedChains(result)).toEqual(
        ['Bitcoin', 'Cardano', 'Zcash'].map(title => expect.objectContaining({ title }))
      );
    });

    it('should handle service errors', async () => {
      mockChainService.getAllSupportedChains.mockRejectedValue(new Error('Service error'));

      const result = await command['executeCommand'](mockOptions);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Failed to list chains: Service error');
    });

    it('should include format information', async () => {
      const result = await command['executeCommand'](mockOptions);

      expect(result.success).toBe(true);
      const chain = listedChains(result)[0];
      // In simple mode, formats shows the count when more than one is supported.
      expect(chain).toHaveProperty('formats', 3);
    });

    it('should include capability information in geek mode', async () => {
      const geekOptions = { ...mockOptions, geek: true };
      const result = await command['executeCommand'](geekOptions);

      expect(result.success).toBe(true);
      const chain = listedChains(result)[0];
      expect(chain).toHaveProperty('features', {
        mnemonic: true,
        multipleAddresses: true,
        vanityGeneration: true,
        customDerivation: true,
      });
    });

    it('should handle chains with no formats', async () => {
      mockChainService.getAvailableFormats.mockResolvedValue([]);

      const result = await command['executeCommand'](mockOptions);

      expect(result.success).toBe(true);
      const chain = listedChains(result)[0];
      // In simple mode, single format shows as undefined
      expect(chain).not.toHaveProperty('formats', expect.anything());
    });
  });

  describe('formatChainList', () => {
    const mockChains = [
      {
        id: 'BTC',
        title: 'Bitcoin',
        network: 'Bitcoin',
        formats: ['legacy', 'segwit', 'bech32'],
        status: 'stable',
        features: {
          mnemonic: true,
          multipleAddresses: true,
          vanityGeneration: true,
          customDerivation: true,
        },
        apps: ['Electrum', 'Bitcoin Core'],
      },
      {
        id: 'ETH',
        title: 'Ethereum',
        network: 'EVM',
        formats: ['default'],
        status: 'stable',
        features: {
          mnemonic: true,
          multipleAddresses: true,
          vanityGeneration: false,
          customDerivation: true,
        },
        apps: ['MetaMask', 'Trust Wallet'],
      },
    ];

    it('should format simple chain list', () => {
      const formatted = command.formatChainList(mockChains, false);

      expect(formatted).toContain('Supported Blockchain Networks (2)');
      expect(formatted).toContain('BTC      - Bitcoin (Bitcoin)');
      expect(formatted).toContain('ETH      - Ethereum (EVM)');
    });

    it('should format detailed chain list', () => {
      const formatted = command.formatChainList(mockChains, true);

      expect(formatted).toContain('Supported Blockchain Networks (2)');
      expect(formatted).toContain('Formats: legacy, segwit, bech32');
      expect(formatted).toContain('Features: Mnemonic, Multiple Addresses, Vanity Generation, Custom Derivation');
      expect(formatted).toContain('Wallets: Electrum, Bitcoin Core');
      expect(formatted).toContain('Summary:');
      expect(formatted).toContain('Total chains: 2');
    });

    it('should handle empty chain list', () => {
      const formatted = command.formatChainList([], false);

      expect(formatted).toBe('No supported chains found.');
    });

    it('should handle chains with errors', () => {
      const chainsWithError = [
        {
          ...mockChains[0],
          error: 'Configuration error',
        },
      ];

      const formatted = command.formatChainList(chainsWithError, true);

      expect(formatted).toContain('Error: Configuration error');
    });
  });

  describe('usage information', () => {
    it('should provide usage examples', () => {
      const examples = command.getUsageExamples();
      
      expect(examples).toContain('cw -l                        # List all supported chains');
      expect(examples).toContain('cw --list                    # List all supported chains');
      expect(examples.length).toBeGreaterThan(0);
    });

    it('should provide supported options', () => {
      const options = command.getSupportedOptions();
      
      expect(options).toContain('-l, --list                   List all supported blockchain networks');
      expect(options).toContain('--geek                       Show detailed technical information');
      expect(options.length).toBeGreaterThan(0);
    });
  });

  describe('integration with base class', () => {
    it('should execute full command flow successfully', async () => {
      const testChainConfig: ChainConfig = {
        title: 'Bitcoin',
        network: 'Bitcoin',
        startsWith: 'bc1|1|3',
        prefixTest: '[13bc]',
        flags: ['m', 'n', 'p', 's', 'f'],
        apps: ['Electrum', 'Bitcoin Core'],
        tested: true,
        beta: false,
      };

      const testCapabilities: GeneratorCapabilities = {
        supportsMnemonic: true,
        supportsMultipleAddresses: true,
        supportsPrefix: true,
        supportsSuffix: true,
        supportsFormats: true,
        availableFormats: ['legacy', 'segwit', 'bech32'],
        maxAddresses: 1000,
        supportedMnemonicLengths: [12, 24],
      };

      mockChainService.getAllSupportedChains.mockResolvedValue(['BTC']);
      mockChainService.loadChainConfig.mockResolvedValue(testChainConfig);
      mockChainService.getAvailableFormats.mockResolvedValue(['bech32']);
      mockWalletService.getGeneratorCapabilities.mockResolvedValue(testCapabilities);

      const result = await command.execute(mockOptions);

      expect(result.success).toBe(true);
      expect(result.exitCode).toBe(0);
      expect(result.message).toContain('Found 1 supported blockchain networks');
    });
  });
});