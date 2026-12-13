/**
 * Error classes for different failure scenarios
 */

/**
 * Base error class for all cryptowallet-cli errors
 */
export abstract class CryptoWalletError extends Error {
  /** Error code for programmatic handling */
  public readonly code: string;
  /** Additional error context */
  public readonly context: Record<string, unknown> | undefined;

  constructor(message: string, code: string, context?: Record<string, unknown>) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.context = context;
    
    // Maintains proper stack trace for where our error was thrown (only available on V8)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

/**
 * Error thrown when a requested chain is not supported
 */
export class ChainNotSupportedError extends CryptoWalletError {
  constructor(message: string, chainId?: string) {
    super(
      message,
      'CHAIN_NOT_SUPPORTED',
      { chainId }
    );
  }
}

/**
 * Error thrown when chain configuration is invalid or corrupted
 */
export class ChainConfigurationError extends CryptoWalletError {
  constructor(chainId: string, reason: string) {
    super(
      `Chain configuration error for "${chainId}": ${reason}`,
      'CHAIN_CONFIG_ERROR',
      { chainId, reason }
    );
  }
}

/**
 * Error thrown when a requested format is not supported by a chain
 */
export class FormatNotSupportedError extends CryptoWalletError {
  constructor(chainId: string, format: string, availableFormats: string[]) {
    super(
      `Format "${format}" is not supported for chain "${chainId}". Available formats: ${availableFormats.join(', ')}`,
      'FORMAT_NOT_SUPPORTED',
      { chainId, format, availableFormats }
    );
  }
}

/**
 * Error thrown when mnemonic validation fails
 */
export class InvalidMnemonicError extends CryptoWalletError {
  constructor(reason?: string) {
    super(
      `Invalid mnemonic phrase${reason ? `: ${reason}` : ''}`,
      'INVALID_MNEMONIC',
      { reason }
    );
  }
}

/**
 * Error thrown when wallet generation fails
 */
export class WalletGenerationError extends CryptoWalletError {
  constructor(chainId: string, reason: string, originalError?: Error) {
    super(
      `Wallet generation failed for "${chainId}": ${reason}`,
      'WALLET_GENERATION_ERROR',
      { chainId, reason, originalError: originalError?.message }
    );
  }
}

/**
 * Error thrown when CLI options are invalid
 */
export class InvalidOptionsError extends CryptoWalletError {
  constructor(reason: string, invalidOptions?: string[]) {
    super(
      `Invalid CLI options: ${reason}`,
      'INVALID_OPTIONS',
      { reason, invalidOptions }
    );
  }
}

/**
 * Error thrown when prefix/suffix contains invalid characters
 */
export class InvalidConstraintError extends CryptoWalletError {
  constructor(type: 'prefix' | 'suffix', value: string, validPattern: string) {
    super(
      `Invalid ${type} "${value}". Must match pattern: ${validPattern}`,
      'INVALID_CONSTRAINT',
      { type, value, validPattern }
    );
  }
}

/**
 * Error thrown when file operations fail
 */
export class FileOperationError extends CryptoWalletError {
  constructor(operation: string, filePath: string, reason: string) {
    super(
      `File ${operation} failed for "${filePath}": ${reason}`,
      'FILE_OPERATION_ERROR',
      { operation, filePath, reason }
    );
  }
}

/**
 * Error thrown when worker thread operations fail
 */
export class WorkerError extends CryptoWalletError {
  constructor(workerId: number, reason: string) {
    super(
      `Worker thread ${workerId} error: ${reason}`,
      'WORKER_ERROR',
      { workerId, reason }
    );
  }
}

/**
 * Error thrown when cryptographic operations fail
 */
export class CryptographicError extends CryptoWalletError {
  constructor(operation: string, reason: string) {
    super(
      `Cryptographic operation "${operation}" failed: ${reason}`,
      'CRYPTOGRAPHIC_ERROR',
      { operation, reason }
    );
  }
}

/**
 * Error thrown when SDK initialization fails
 */
export class SDKInitializationError extends CryptoWalletError {
  constructor(reason: string) {
    super(
      `SDK initialization failed: ${reason}`,
      'SDK_INITIALIZATION_ERROR',
      { reason }
    );
  }
}

/**
 * Error thrown when validation fails
 */
export class ValidationError extends CryptoWalletError {
  constructor(field: string, value: unknown, reason: string) {
    super(
      `Validation failed for "${field}" with value "${value}": ${reason}`,
      'VALIDATION_ERROR',
      { field, value, reason }
    );
  }
}

/**
 * Error thrown when timeout occurs during generation
 */
export class TimeoutError extends CryptoWalletError {
  constructor(operation: string, timeoutMs: number) {
    super(
      `Operation "${operation}" timed out after ${timeoutMs}ms`,
      'TIMEOUT_ERROR',
      { operation, timeoutMs }
    );
  }
}

/**
 * Type guard to check if an error is a CryptoWalletError
 */
export function isCryptoWalletError(error: unknown): error is CryptoWalletError {
  return error instanceof CryptoWalletError;
}

/**
 * Utility function to extract error information
 */
export function getErrorInfo(error: unknown): {
  message: string;
  code: string | undefined;
  context: Record<string, unknown> | undefined;
} {
  if (isCryptoWalletError(error)) {
    return {
      message: error.message,
      code: error.code,
      context: error.context,
    };
  }
  
  return {
    message: typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
      ? error.message
      : 'Unknown error',
    code: undefined,
    context: undefined,
  };
}
