/**
 * Base abstract class for CLI commands
 * Implements the command pattern for CLI operations
 */

import type { 
  ParsedCliOptions, 
  CommandResult, 
  CommandRunOptions,
  CliValidationResult 
} from '../../types/cli.js';

/**
 * Abstract base class for all CLI commands
 */
export abstract class BaseCommand {
  /**
   * Execute the command with the given options
   * @param options - Parsed CLI options
   * @param context - Command execution context
   * @returns Promise resolving to command result
   */
  async execute(options: ParsedCliOptions, context?: CommandRunOptions): Promise<CommandResult> {
    try {
      // Validate options before execution
      const validation = await this.validate(options);
      if (!validation.isValid) {
        return {
          success: false,
          exitCode: 1,
          error: validation.error!,
        };
      }

      // Show warnings if any
      if (validation.warnings && validation.warnings.length > 0) {
        for (const warning of validation.warnings) {
          console.warn(`Warning: ${warning}`);
        }
      }

      // Execute the command
      const result = await this.executeCommand(validation.options || options, context);
      
      return {
        success: true,
        exitCode: 0,
        ...result,
      };
    } catch (error) {
      return {
        success: false,
        exitCode: 1,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get command name for help and error messages
   */
  abstract getCommandName(): string;

  /**
   * Get command description for help
   */
  abstract getDescription(): string;

  /**
   * Validate command-specific options
   * @param options - CLI options to validate
   * @returns Validation result
   */
  protected abstract validate(options: ParsedCliOptions): Promise<CliValidationResult>;

  /**
   * Execute the actual command logic
   * @param options - Validated CLI options
   * @param context - Command execution context
   * @returns Promise resolving to partial command result
   */
  protected abstract executeCommand(
    options: ParsedCliOptions, 
    context?: CommandRunOptions
  ): Promise<Partial<CommandResult>>;

  /**
   * Common validation helper for chain ID
   * @param chainId - Chain identifier to validate
   * @returns Validation result
   */
  protected validateChainId(chainId: string): { isValid: boolean; error?: string } {
    if (!chainId || chainId.trim().length === 0) {
      return { isValid: false, error: 'Chain ID is required' };
    }

    // Basic format validation - should be uppercase letters and numbers
    if (!/^[A-Z0-9]+$/.test(chainId)) {
      return { 
        isValid: false, 
        error: 'Chain ID must contain only uppercase letters and numbers' 
      };
    }

    return { isValid: true };
  }

  /**
   * Common validation helper for number of addresses
   * @param number - Number of addresses to validate
   * @returns Validation result
   */
  protected validateNumberOfAddresses(number: number): { isValid: boolean; error?: string } {
    if (number < 1) {
      return { isValid: false, error: 'Number of addresses must be at least 1' };
    }

    if (number > 1000) {
      return { 
        isValid: false, 
        error: 'Number of addresses cannot exceed 1000 for performance reasons' 
      };
    }

    return { isValid: true };
  }

  /**
   * Common validation helper for prefix/suffix constraints
   * @param prefix - Prefix constraint
   * @param suffix - Suffix constraint
   * @returns Validation result
   */
  protected validateConstraints(
    prefix?: string, 
    suffix?: string
  ): { isValid: boolean; error?: string; warnings?: string[] } {
    const warnings: string[] = [];

    // Check if both prefix and suffix are specified
    if (prefix && suffix) {
      warnings.push('Using both prefix and suffix constraints may significantly increase generation time');
    }

    // Validate prefix length
    if (prefix && prefix.length > 10) {
      return { 
        isValid: false, 
        error: 'Prefix cannot be longer than 10 characters for performance reasons' 
      };
    }

    // Validate suffix length
    if (suffix && suffix.length > 10) {
      return { 
        isValid: false, 
        error: 'Suffix cannot be longer than 10 characters for performance reasons' 
      };
    }

    // Check for invalid characters (basic validation)
    const invalidChars = /[^a-zA-Z0-9]/;
    if (prefix && invalidChars.test(prefix)) {
      return { 
        isValid: false, 
        error: 'Prefix contains invalid characters. Only alphanumeric characters are allowed' 
      };
    }

    if (suffix && invalidChars.test(suffix)) {
      return { 
        isValid: false, 
        error: 'Suffix contains invalid characters. Only alphanumeric characters are allowed' 
      };
    }

    return { 
      isValid: true, 
      ...(warnings.length > 0 && { warnings })
    };
  }

  /**
   * Common validation helper for thread count
   * @param threads - Number of threads
   * @returns Validation result
   */
  protected validateThreadCount(threads?: number): { isValid: boolean; error?: string } {
    if (threads === undefined) {
      return { isValid: true };
    }

    if (threads < 1) {
      return { isValid: false, error: 'Thread count must be at least 1' };
    }

    if (threads > 16) {
      return { 
        isValid: false, 
        error: 'Thread count cannot exceed 16 for performance reasons' 
      };
    }

    return { isValid: true };
  }

  /**
   * Format error message with command context
   * @param error - Error message
   * @returns Formatted error message
   */
  protected formatError(error: string): string {
    return `${this.getCommandName()}: ${error}`;
  }

  /**
   * Format success message with command context
   * @param message - Success message
   * @returns Formatted success message
   */
  protected formatSuccess(message: string): string {
    return message;
  }
}