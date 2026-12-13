/**
 * Generate Wallet Command
 * Handles wallet generation for specified blockchain
 */

import type { 
  ParsedCliOptions, 
  CommandResult, 
  CommandRunOptions,
  CliValidationResult 
} from '../../types/cli.js';
import type { WalletGenerationOptions, WalletResult } from '../../types/wallet.js';
import type { ChainConfig } from '../../types/chain.js';
import type { WalletGenerationService } from '../../core/wallet/WalletGenerationService.js';
import type { ChainConfigService } from '../../core/chain/ChainConfigService.js';
import type { OutputService } from '../../types/services.js';

import { BaseCommand } from './BaseCommand.js';
import { ChainNotSupportedError } from '../../types/errors.js';
import { OutputServiceImpl } from '../../core/services/OutputService.js';
import {
  buildWalletDisplayOptions,
  displayAsText,
} from '../parseCliOptions.js';
import os from 'os';

export async function displayGeneratedWallet(
  outputService: OutputService,
  result: WalletResult,
  chainConfig: ChainConfig,
  options: ParsedCliOptions,
): Promise<boolean> {
  const displayed = outputService.displayCompleteWalletInfo(
    result, chainConfig, buildWalletDisplayOptions(result, chainConfig, options),
  );
  if (displayAsText(options)) {
    return true;
  }
  return outputService.exportToCsvWithMasterMessage(result, options.filename, displayed);
}

/**
 * Command for generating cryptocurrency wallets
 */
export class GenerateWalletCommand extends BaseCommand {
  private outputService: OutputService;

  constructor(
    private walletService: WalletGenerationService,
    private chainService: ChainConfigService,
    outputService?: OutputService
  ) {
    super();
    this.outputService = outputService ?? new OutputServiceImpl();
  }

  getCommandName(): string {
    return 'generate';
  }

  getDescription(): string {
    return 'Generate cryptocurrency wallet addresses';
  }

  protected async validate(options: ParsedCliOptions): Promise<CliValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Resolve chain ID with case-insensitive lookup
    let resolvedChainId: string;
    try {
      resolvedChainId = await this.chainService.resolveChainId(options.chain);
      // Update options with resolved chain ID
      options.chain = resolvedChainId;
    } catch (error) {
      if (error instanceof ChainNotSupportedError) {
        errors.push(error.message);
      } else {
        errors.push(`Chain resolution failed: ${error instanceof Error ? error.message : String(error)}`);
      }
      // Can't continue validation without a valid chain
      return {
        isValid: false,
        error: errors.join('; '),
        options,
      };
    }

    // Validate chain ID format
    const chainValidation = this.validateChainId(resolvedChainId);
    if (chainValidation.error) {
      errors.push(chainValidation.error);
    }

    // Validate number of addresses
    const numberValidation = this.validateNumberOfAddresses(options.number);
    if (numberValidation.error) {
      errors.push(numberValidation.error);
    }

    // Validate constraints (prefix/suffix)
    const constraintValidation = this.validateConstraints(options.prefix, options.suffix);
    if (constraintValidation.error) {
      errors.push(constraintValidation.error);
    }
    if (constraintValidation.warnings) {
      warnings.push(...constraintValidation.warnings);
    }

    // Validate thread count
    const threadValidation = this.validateThreadCount(options.threads);
    if (threadValidation.error) {
      errors.push(threadValidation.error);
    }

    // Validate format if specified
    if (options.format && chainValidation.isValid) {
      try {
        const availableFormats = await this.walletService.getAvailableFormats(resolvedChainId);

        if (availableFormats.length > 0) {
          // Case-insensitive format matching
          const formatLower = options.format.toLowerCase();
          const availableFormatsLower = availableFormats.map(f => f.toLowerCase());
          
          if (!availableFormatsLower.includes(formatLower)) {
            errors.push(`Format '${options.format}' is not available for chain '${resolvedChainId}'. Available formats: ${availableFormats.join(', ')}`);
          } else {
            // Update options with the correctly cased format
            const formatIndex = availableFormatsLower.indexOf(formatLower);
            const correctFormat = availableFormats[formatIndex];
            if (correctFormat) {
              options.format = correctFormat;
            }
          }
        }
      } catch {

        // If we can't get formats, it might be a chain without multiple formats
        // This is not necessarily an error
      }
    }

    // Validate mnemonic if provided
    if (options.mnemonic && options.mnemonic.trim().length > 0) {
      try {
        const isValidMnemonic = await this.walletService.validateMnemonic(options.mnemonic, resolvedChainId);
        if (!isValidMnemonic) {
          errors.push('Invalid mnemonic phrase provided');
        }
      } catch (error) {
        errors.push(`Mnemonic validation failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    // Validate generator capabilities
    if (errors.length === 0) {
      try {
        const generationOptions: WalletGenerationOptions = {
          chainId: resolvedChainId,
          ...(options.format && { format: options.format }),
          ...(options.mnemonic && { mnemonic: options.mnemonic }),
          numberOfAddresses: options.number,
          ...(options.prefix && { prefix: options.prefix }),
          ...(options.suffix && { suffix: options.suffix }),
          prefixIsCaseSensitive: options.prefixIsCaseSensitive,
          suffixIsCaseSensitive: options.suffixIsCaseSensitive,
        };

        const capabilityValidation = await this.walletService.validateGenerationOptions(generationOptions);
        if (!capabilityValidation.isValid) {
          errors.push(...capabilityValidation.errors);
        }
      } catch (error) {
        errors.push(`Capability validation failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    return {
      isValid: errors.length === 0,
      ...(errors.length > 0 && { error: errors.join('; ') }),
      ...(warnings.length > 0 && { warnings }),
      options,
    };
  }

  protected async executeCommand(
    options: ParsedCliOptions,
    context?: CommandRunOptions
  ): Promise<Partial<CommandResult>> {
    try {
      // Initialize output service
      await this.outputService.initialize();

      // Thread banner is shown once on the main thread before workers start
      if (!context?.suppressThreadInfo && this.shouldShowThreadInfo(options)) {
        const usedThreads = this.calculateUsedThreads(options);
        const totalThreads = os.cpus().length;
        this.outputService.displayThreadInfo(usedThreads, totalThreads);
      }

      // Prepare wallet generation options
      const generationOptions: WalletGenerationOptions = {
        chainId: options.chain,
        ...(options.format && { format: options.format }),
        ...(options.mnemonic && { mnemonic: options.mnemonic }),
        numberOfAddresses: options.number,
        ...(options.prefix && { prefix: options.prefix }),
        ...(options.suffix && { suffix: options.suffix }),
        prefixIsCaseSensitive: options.prefixIsCaseSensitive,
        suffixIsCaseSensitive: options.suffixIsCaseSensitive,
      };

      // Generate wallet
      const result = await this.walletService.generateWallet(generationOptions);

      if (result.error) {
        // Display error using OutputService with context
        const error = new Error(result.error);
        this.outputService.displayError(error, { 
          chainId: options.chain, 
          operation: 'wallet generation' 
        });
        return {
          success: false,
          error: result.error,
        };
      }

      const baseConfig = await this.chainService.loadChainConfig(options.chain);
      const displayFormat =
        options.format || (result.format ?? baseConfig.defaultFormat);
      const chainConfig =
        baseConfig.formats && Object.keys(baseConfig.formats).length > 0
          ? this.chainService.resolveChainFormat(baseConfig, displayFormat)
          : baseConfig;
      if (!(await displayGeneratedWallet(this.outputService, result, chainConfig, options))) {
        return { success: false, exitCode: 1, error: 'CSV export failed' };
      }

      // Return successful result (output already displayed)
      return {
        success: true,
        data: { ...result },
      };
    } catch (error) {
      // Display error using OutputService with context
      const errorObj = error instanceof Error ? error : new Error(String(error));
      this.outputService.displayError(errorObj, { 
        chainId: options.chain, 
        operation: 'wallet generation' 
      });
      
      return {
        success: false,
        error: `Wallet generation failed: ${errorObj.message}`,
      };
    } finally {
      // Cleanup output service
      await this.outputService.cleanup();
    }
  }

  /**
   * Get usage examples for this command
   */
  getUsageExamples(): string[] {
    return [
      'cw -c BTC                    # Generate Bitcoin wallet',
      'cw -c ETH -n 5               # Generate 5 Ethereum addresses',
      'cw -c BTC -f bech32          # Generate Bitcoin with bech32 format',
      'cw -c ETH -p abc             # Generate Ethereum address with prefix "abc"',
      'cw -c BTC -m "your mnemonic" # Generate from existing mnemonic',
    ];
  }

  /**
   * Get supported options for this command
   */
  getSupportedOptions(): string[] {
    return [
      '-c, --chain <chain>         Blockchain to generate wallet for',
      '-n, --number <number>       Number of addresses to generate (default: 1)',
      '-f, --format <format>       Address format (if supported by chain)',
      '-m, --mnemonic [mnemonic]   Use existing mnemonic or generate new one',
      '-p, --prefix <prefix>       Desired address prefix (vanity generation)',
      '-s, --suffix <suffix>       Desired address suffix (vanity generation)',
      '--prefix-sensitive          Case-sensitive prefix matching',
      '--suffix-sensitive          Case-sensitive suffix matching',
      '-t, --threads <threads>     Number of threads for generation (default: 1)',
      '--geek                       Show additional technical information',
      '--qr                         Display QR codes for addresses',
      '--copy                       Copy result to clipboard',
      '--csv [filename]             Export to CSV file',
    ];
  }

  /**
   * Check if thread information should be displayed
   */
  private shouldShowThreadInfo(options: ParsedCliOptions): boolean {
    return this.outputService.shouldUseMultiThreading({
      prefix: options.prefix,
      suffix: options.suffix,
      threads: options.threads
    });
  }

  /**
   * Calculate the number of threads being used for generation
   */
  private calculateUsedThreads(options: ParsedCliOptions): number {
    if (options.threads) {
      return Math.min(options.threads, os.cpus().length);
    }
    
    // If using vanity generation without explicit thread count, use optimal count
    if (options.prefix || options.suffix) {
      return this.outputService.calculateOptimalThreadCount(undefined, os.cpus().length);
    }
    
    return 1;
  }
}
