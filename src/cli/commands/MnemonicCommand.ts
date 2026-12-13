/**
 * Mnemonic Command
 * Handles mnemonic phrase generation and validation
 */

import type { 
  ParsedCliOptions, 
  CommandResult, 
  CliValidationResult 
} from '../../types/cli.js';
import type { ChainConfigService } from '../../core/chain/ChainConfigService.js';

const MNEMONIC_WORD_COUNTS = [12, 15, 18, 21, 24] as const;
type MnemonicWordCount = (typeof MNEMONIC_WORD_COUNTS)[number];

function toMnemonicWordCount(value: number): MnemonicWordCount {
  return (MNEMONIC_WORD_COUNTS as readonly number[]).includes(value)
    ? (value as MnemonicWordCount)
    : 12;
}

import { BaseCommand } from './BaseCommand.js';
import { MnemonicService } from '../../core/services/MnemonicService.js';
import { OutputServiceImpl } from '../../core/services/OutputService.js';
import { ChainNotSupportedError } from '../../types/errors.js';



/**
 * Command for generating and validating mnemonic phrases
 */
export class MnemonicCommand extends BaseCommand {
  private mnemonicService: MnemonicService;
  private outputService: OutputServiceImpl;

  constructor(private chainService: ChainConfigService) {
    super();
    this.mnemonicService = new MnemonicService();
    this.outputService = new OutputServiceImpl();
  }

  getCommandName(): string {
    return 'mnemonic';
  }

  getDescription(): string {
    return 'Generate or validate mnemonic phrases';
  }

  protected async validate(options: ParsedCliOptions): Promise<CliValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Parse mnemonic option to determine mode
    const mnemonicInfo = this.parseMnemonicOption(options.mnemonic);
    
    if (mnemonicInfo.mode === 'validate') {
      // Validation mode - check if the provided mnemonic is valid
      const mnemonicWords = mnemonicInfo.value.split(/\s+/);
      
      // Check word count
      if (![12, 15, 18, 21, 24].includes(mnemonicWords.length)) {
        errors.push(`Invalid mnemonic length: ${mnemonicWords.length} words. Must be 12, 15, 18, 21, or 24 words`);
      }

      // If chain is specified, resolve it with case-insensitive lookup
      if (options.chain) {
        try {
          const resolvedChainId = await this.chainService.resolveChainId(options.chain);
          // Update options with resolved chain ID
          options.chain = resolvedChainId;
        } catch (error) {
          if (error instanceof ChainNotSupportedError) {
            errors.push(error.message);
          } else {
            errors.push(`Chain resolution failed: ${error instanceof Error ? error.message : String(error)}`);
          }
        }
      }
    } else {
      // Generation mode - validate generation parameters
      const wordCount = mnemonicInfo.mode === 'generate' ? mnemonicInfo.wordCount : 12;
      if (![12, 15, 18, 21, 24].includes(wordCount)) {
        errors.push('Mnemonic length must be 12, 15, 18, 21, or 24 words');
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
  ): Promise<Partial<CommandResult>> {
    try {
      // Parse mnemonic option to determine what to do
      const mnemonicInfo = this.parseMnemonicOption(options.mnemonic);
      
      if (mnemonicInfo.mode === 'validate') {
        // Validate existing mnemonic
        return await this.validateMnemonicPhrase(mnemonicInfo.value, options.chain);
      } else {
        // Generate new mnemonic with specified word count
        const wordCount = mnemonicInfo.mode === 'generate' ? mnemonicInfo.wordCount : 12;
        return await this.generateMnemonicPhrase({ ...options, number: wordCount });
      }
    } catch (error) {
      return {
        success: false,
        error: `Mnemonic operation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Parse mnemonic option to determine mode and parameters
   */
  private parseMnemonicOption(mnemonic: string):
    | { mode: 'generate'; wordCount: MnemonicWordCount }
    | { mode: 'validate'; value: string } {
    const value = mnemonic.trim();
    if (/\s/.test(value)) {
      return { mode: 'validate', value };
    }
    const wordCount = MNEMONIC_WORD_COUNTS.find((count) => String(count) === value) ?? 12;
    return { mode: 'generate', wordCount };
  }

  /**
   * Generate a new mnemonic phrase
   */
  private async generateMnemonicPhrase(options: ParsedCliOptions): Promise<Partial<CommandResult>> {
    try {
      // Determine mnemonic length (default to 12 words)
      const chainId = options.chain || 'BTC';
      const length = chainId === 'TON'
        ? (options.mnemonic.trim() === '12' ? 12 : 24)
        : toMnemonicWordCount(options.number);
      
      // Generate mnemonic using the MnemonicService
      const mnemonicResult = await this.mnemonicService.generateMnemonic({
        chainId: chainId === 'TON' ? 'TON' : 'BTC',
        length,
        language: 'english'
      });
      
      const result = {
        mnemonic: mnemonicResult.mnemonic,
        wordCount: length,
        entropy: mnemonicResult.metadata?.entropyBits,
        isValid: true,
        type: mnemonicResult.type,
        isBip39Compatible: mnemonicResult.isBip39Compatible,
      };

      await this.outputService.initialize();

      if (options.geek) {
        const words = mnemonicResult.mnemonic.split(' ');
        const entropyBits = mnemonicResult.metadata?.entropyBits ?? this.getEntropyBits(length);
        this.outputService.displayMnemonicGeneration(mnemonicResult.mnemonic, length, options.copy);
        console.log(
          [
            `📊 Technical Details:`,
            `   • Chain: ${chainId}`,
            `   • Mnemonic Type: ${mnemonicResult.type}`,
            `   • BIP39 Compatible: ${mnemonicResult.isBip39Compatible ? 'Yes' : 'No'}`,
            `   • Entropy: ${entropyBits} bits`,
            `   • Security Level: ${this.getSecurityLevel(length)}`,
            `   • Word List: ${mnemonicResult.metadata?.language ?? 'English'}`,
            ``,
            `📝 Word Breakdown:`,
            ...words.map((word, index) => `   ${(index + 1).toString().padStart(2, ' ')}. ${word}`),
          ].join('\n')
        );
      } else {
        this.outputService.displayMnemonicGeneration(
          mnemonicResult.mnemonic,
          length,
          options.copy
        );
      }

      return {
        success: true,
        data: result,
      };
    } catch (error) {
      return {
        success: false,
        error: `Mnemonic generation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Validate an existing mnemonic phrase
   */
  private async validateMnemonicPhrase(
    mnemonic: string, 
    chainId?: string
  ): Promise<Partial<CommandResult>> {
    try {
      const trimmedMnemonic = mnemonic.trim();
      const words = trimmedMnemonic.split(/\s+/);
      
      // Use MnemonicService for validation
      const defaultChain = chainId ?? 'BTC';
      const isValidForChain = await this.mnemonicService.validateMnemonic(trimmedMnemonic, defaultChain);
      
      const result = {
        mnemonic: trimmedMnemonic,
        wordCount: words.length,
        isValid: isValidForChain,
        validationResults: {
          chainSpecific: isValidForChain,
          wordCount: [12, 15, 18, 21, 24].includes(words.length),
          chainId: defaultChain,
        },
      };

      // Get supported lengths for the chain
      const supportedLengths = this.mnemonicService.getSupportedLengths(defaultChain);
      const isValidLength = supportedLengths.includes(words.length);

      const overallValid = result.validationResults.chainSpecific && isValidLength;

      if (overallValid) {
        return {
          success: true,
          message: `✅ Mnemonic phrase is valid${chainId ? ` for ${chainId}` : ''}`,
          data: result,
        };
      } else {
        const errors = [];
        if (!result.validationResults.chainSpecific) {
          errors.push(`Invalid mnemonic for chain ${defaultChain}`);
        }
        if (!isValidLength) {
          errors.push(`Invalid word count for ${defaultChain}. Supported: ${supportedLengths.join(', ')}`);
        }

        return {
          success: false,
          error: `❌ Mnemonic validation failed: ${errors.join(', ')}`,
          data: result,
        };
      }
    } catch (error) {
      return {
        success: false,
        error: `Mnemonic validation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Get entropy bits for word count
   */
  private getEntropyBits(wordCount: number): number {
    const entropyMap: Record<number, number> = {
      12: 128,
      15: 160,
      18: 192,
      21: 224,
      24: 256,
    };
    
    return entropyMap[wordCount] ?? 128;
  }

  /**
   * Calculate entropy information
   */


  /**
   * Get security level description
   */
  private getSecurityLevel(wordCount: number): string {
    const securityLevels: Record<number, string> = {
      12: 'Standard (128-bit security)',
      15: 'Enhanced (160-bit security)',
      18: 'High (192-bit security)',
      21: 'Very High (224-bit security)',
      24: 'Maximum (256-bit security)',
    };
    
    return securityLevels[wordCount] ?? 'Unknown';
  }

  /**
   * Get usage examples for this command
   */
  getUsageExamples(): string[] {
    return [
      'cw -m                        # Generate 12-word BIP39 mnemonic (default)',
      'cw -m 24                     # Generate 24-word BIP39 mnemonic',
      'cw -m -c BTC                 # Generate Bitcoin-specific mnemonic',
      'cw -m -c TON                 # Generate TON-specific mnemonic (24 words)',
      'cw -m -c XLM                 # Generate Stellar-specific mnemonic',
      'cw -m "word1 word2..."       # Validate existing mnemonic',
      'cw -m "word1 word2..." -c BTC # Validate mnemonic for Bitcoin',
      'cw -m --geek                 # Generate with technical details',
      'cw -m 15 -c ETH --geek       # Generate 15-word Ethereum mnemonic with details',
    ];
  }

  /**
   * Get supported options for this command
   */
  getSupportedOptions(): string[] {
    return [
      '-m, --mnemonic [value]       Generate mnemonic (default 12 words), specify word count, or validate existing',
      '-c, --chain <chain>          Validate mnemonic for specific chain',
      '--geek                       Show technical details and entropy information',
    ];
  }

  /**
   * Get supported mnemonic lengths
   */
  getSupportedLengths(): number[] {
    return [12, 15, 18, 21, 24];
  }

  /**
   * Check if word count is valid
   */
  isValidWordCount(count: number): boolean {
    return this.getSupportedLengths().includes(count);
  }

  /**
   * Get recommended word count
   */
  getRecommendedWordCount(): number {
    return 12; // Most commonly used and supported
  }
}
