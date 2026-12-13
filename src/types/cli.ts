/**
 * CLI-specific types and interfaces
 */

/**
 * Complete CLI options interface
 */
export interface CliOptions {
  /** Target blockchain chain */
  chain: string;
  /** Copy result to clipboard */
  copy?: boolean;
  /** CSV export (boolean or filename) */
  csv?: string | boolean;
  /** Wallet format type */
  format?: string;
  /** Output filename */
  filename?: string;
  /** Display additional geeky information */
  geek?: boolean;
  /** List all supported chains */
  list?: boolean;
  /** Mnemonic phrase (string or boolean for generation only) */
  mnemonic?: string | boolean;
  /** Number of wallets to generate */
  number?: number;
  /** Output format */
  output?: string;
  /** Desired wallet prefix (case-insensitive) */
  prefix?: string;
  /** Desired wallet prefix (case-sensitive) */
  prefixSensitive?: string;
  /** Display QR code */
  qr?: boolean;
  /** Strict mnemonic recovery from standard input */
  recover?: boolean;
  /** Desired wallet suffix (case-insensitive) */
  suffix?: string;
  /** Desired wallet suffix (case-sensitive) */
  suffixSensitive?: string;
  /** Number of threads for generation */
  threads?: number;
  /** Display version */
  version?: boolean;
  /** Show donation information */
  donate?: boolean;
}

/**
 * Parsed and normalized CLI options
 */
export interface ParsedCliOptions {
  /** Target blockchain chain */
  chain: string;
  /** Output filename */
  filename: string;
  /** Wallet format type */
  format: string;
  /** Display additional information */
  geek: boolean;
  /** Mnemonic phrase */
  mnemonic: string;
  /** Number of wallets to generate */
  number: number;
  /** Whether the caller supplied the address count flag */
  numberSpecified?: boolean;
  /** Output format */
  output?: string;
  /** Desired wallet prefix */
  prefix: string;
  /** Whether prefix matching is case-sensitive */
  prefixIsCaseSensitive: boolean;
  /** Desired wallet suffix */
  suffix: string;
  /** Whether suffix matching is case-sensitive */
  suffixIsCaseSensitive: boolean;
  /** Copy to clipboard */
  copy?: boolean;
  /** Display QR code */
  qr?: boolean;
  /** Number of threads */
  threads?: number;
  /** CSV export requested (-D / -o csv) */
  csv?: boolean | string;
}

/**
 * CLI command types
 */
export type CliCommand = 
  | 'generate'
  | 'list'
  | 'version'
  | 'donate'
  | 'mnemonic';

/**
 * CLI output format types
 */
export type OutputFormat = 
  | 'console'
  | 'csv'
  | 'json'
  | 'clipboard';

/**
 * CLI validation result
 */
export interface CliValidationResult {
  /** Whether the options are valid */
  isValid: boolean;
  /** Error message if validation failed */
  error?: string;
  /** Warnings for the user */
  warnings?: string[];
  /** Parsed and normalized options */
  options?: ParsedCliOptions;
}

/**
 * Optional flags passed to command.execute() (main thread / workers)
 */
export interface CommandRunOptions {
  /** Set when running inside a worker thread (skip duplicate thread banners) */
  suppressThreadInfo?: boolean;
  /** Capture console output for postMessage to main thread */
  captureOutput?: boolean;
}

/**
 * Full command execution context (when routing needs argv/env)
 */
export interface CommandContext extends CommandRunOptions {
  /** Parsed CLI options */
  options: ParsedCliOptions;
  /** Raw command line arguments */
  args: string[];
  /** Environment variables */
  env: Record<string, string | undefined>;
}

/**
 * Command execution result
 */
export interface CommandResult {
  /** Whether the command executed successfully */
  success: boolean;
  /** Exit code */
  exitCode: number;
  /** Output message */
  message?: string;
  /** Error message */
  error?: string;
  /** Generated data (for generate command) */
  data?: Record<string, unknown>;
}

/**
 * Progress callback for long-running operations
 */
export interface ProgressCallback {
  (progress: ProgressInfo): void;
}

/**
 * Progress information
 */
export interface ProgressInfo {
  /** Current step */
  current: number;
  /** Total steps */
  total: number;
  /** Progress percentage (0-100) */
  percentage: number;
  /** Current operation description */
  operation: string;
  /** Elapsed time in milliseconds */
  elapsed: number;
}
