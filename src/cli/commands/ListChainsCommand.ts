/**
 * List Chains Command
 * Displays all supported blockchain networks
 */

import type { 
  ParsedCliOptions, 
  CommandResult, 
  CliValidationResult 
} from '../../types/cli.js';
import type { ChainConfigService } from '../../core/chain/ChainConfigService.js';
import type { WalletGenerationService } from '../../core/wallet/WalletGenerationService.js';

import { BaseCommand } from './BaseCommand.js';

interface ChainListEntry {
  id: string;
  title: string;
  network?: string;
  formats?: string[] | number;
  status?: string;
  features?: {
    mnemonic?: boolean;
    multipleAddresses?: boolean;
    vanityGeneration?: boolean;
    customDerivation?: boolean;
  };
  apps?: string[];
  tested?: boolean;
  beta?: boolean;
  error?: string;
}

/**
 * Command for listing all supported blockchain networks
 */
export class ListChainsCommand extends BaseCommand {
  constructor(
    private chainService: ChainConfigService,
    private walletService: WalletGenerationService
  ) {
    super();
  }

  getCommandName(): string {
    return 'list';
  }

  getDescription(): string {
    return 'List all supported blockchain networks';
  }

  protected async validate(_options: ParsedCliOptions): Promise<CliValidationResult> {
    // List command doesn't require specific validation
    return {
      isValid: true,
      options: _options,
    };
  }

  protected async executeCommand(
    options: ParsedCliOptions
  ): Promise<Partial<CommandResult>> {
    try {
      // Get all supported chains
      const supportedChains = await this.chainService.getAllSupportedChains();

      if (supportedChains.length === 0) {
        return {
          success: true,
          message: 'No supported chains found',
          data: { chains: [] },
        };
      }

      // Get detailed information for each chain
      const chainDetails = await Promise.all(
        supportedChains.map(async (chainId) => {
          try {
            const config = await this.chainService.loadChainConfig(chainId);
            const formats = await this.chainService.getAvailableFormats(chainId);
            const capabilities = await this.walletService.getGeneratorCapabilities(chainId);

            return {
              id: chainId,
              title: config.title,
              network: config.network,
              formats: formats.length > 0 ? formats : ['default'],
              features: {
                mnemonic: capabilities.supportsMnemonic,
                multipleAddresses: capabilities.supportsMultipleAddresses,
                vanityGeneration: capabilities.supportsPrefix || capabilities.supportsSuffix,
                customDerivation: capabilities.supportsFormats,
              },
              apps: config.apps ?? [],
              tested: config.tested !== false,
              beta: config.beta === true,
            };
          } catch (error) {
            // If we can't load details, return basic info
            return {
              id: chainId,
              title: chainId,
              network: 'Unknown',
              formats: ['default'],
              features: {
                mnemonic: false,
                multipleAddresses: false,
                vanityGeneration: false,
                customDerivation: false,
              },
              apps: [],
              tested: false,
              beta: true,
              error: error instanceof Error ? error.message : String(error),
            };
          }
        })
      );

      // Sort chains by title for better presentation
      chainDetails.sort((a, b) => a.title.localeCompare(b.title));

      // Format output based on options
      if (options.geek) {
        // Detailed output for geek mode
        return {
          success: true,
          message: `Found ${chainDetails.length} supported blockchain networks`,
          data: {
            chains: chainDetails,
            summary: {
              total: chainDetails.length,
              tested: chainDetails.filter(c => c.tested).length,
              beta: chainDetails.filter(c => c.beta).length,
              withMultipleFormats: chainDetails.filter(c => c.formats.length > 1).length,
            },
          },
        };
      } else {
        // Simple output for normal mode
        const simpleChains = chainDetails.map(chain => ({
          id: chain.id,
          title: chain.title,
          network: chain.network,
          formats: chain.formats.length > 1 ? chain.formats.length : undefined,
          status: chain.beta ? 'beta' : (chain.tested ? 'stable' : 'untested'),
        }));

        return {
          success: true,
          message: `Found ${simpleChains.length} supported blockchain networks`,
          data: {
            chains: simpleChains,
            total: simpleChains.length,
          },
        };
      }
    } catch (error) {
      return {
        success: false,
        error: `Failed to list chains: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Get usage examples for this command
   */
  getUsageExamples(): string[] {
    return [
      'cw -l                        # List all supported chains',
      'cw --list                    # List all supported chains',
      'cw -l --geek                 # List chains with detailed information',
    ];
  }

  /**
   * Get supported options for this command
   */
  getSupportedOptions(): string[] {
    return [
      '-l, --list                   List all supported blockchain networks',
      '--geek                       Show detailed technical information',
    ];
  }

  /**
   * Format chain list for console output
   * @param chains - Array of chain details
   * @param detailed - Whether to show detailed information
   * @returns Formatted string for console output
   */
  formatChainList(chains: ChainListEntry[], detailed: boolean = false): string {
    if (chains.length === 0) {
      return 'No supported chains found.';
    }

    let output = `\nSupported Blockchain Networks (${chains.length}):\n`;
    output += '='.repeat(50) + '\n\n';

    for (const chain of chains) {
      output += `${chain.id.padEnd(8)} - ${chain.title}`;
      
      if (chain.network && chain.network !== 'Unknown') {
        output += ` (${chain.network})`;
      }

      if (chain.status) {
        const statusColor = chain.status === 'beta' ? '🔶' : 
                           chain.status === 'stable' ? '✅' : '⚠️';
        output += ` ${statusColor}`;
      }

      output += '\n';

      if (detailed) {
        if (Array.isArray(chain.formats) && chain.formats.length > 1) {
          output += `         Formats: ${chain.formats.join(', ')}\n`;
        }

        if (chain.features) {
          const features = [];
          if (chain.features.mnemonic) features.push('Mnemonic');
          if (chain.features.multipleAddresses) features.push('Multiple Addresses');
          if (chain.features.vanityGeneration) features.push('Vanity Generation');
          if (chain.features.customDerivation) features.push('Custom Derivation');
          
          if (features.length > 0) {
            output += `         Features: ${features.join(', ')}\n`;
          }
        }

        if (chain.apps && chain.apps.length > 0) {
          output += `         Wallets: ${chain.apps.join(', ')}\n`;
        }

        if (chain.error) {
          output += `         Error: ${chain.error}\n`;
        }

        output += '\n';
      }
    }

    if (detailed) {
      const tested = chains.filter(c => c.tested).length;
      const beta = chains.filter(c => c.beta).length;
      const multiFormat = chains.filter(c => Array.isArray(c.formats) && c.formats.length > 1).length;

      output += '\nSummary:\n';
      output += `  Total chains: ${chains.length}\n`;
      output += `  Tested: ${tested}\n`;
      output += `  Beta: ${beta}\n`;
      output += `  Multiple formats: ${multiFormat}\n`;
    }

    return output;
  }
}
