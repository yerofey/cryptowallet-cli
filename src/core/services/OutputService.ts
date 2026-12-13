/**
 * Output formatting service implementation
 * Handles console output, CSV export, clipboard operations, and QR code generation
 */

import { constants } from 'node:fs';
import { access, lstat, mkdtemp, rename, rm, rmdir, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, resolve, sep } from 'node:path';
import chalk from 'chalk';
import qrcode from 'qrcode-terminal';
import { createObjectCsvStringifier } from 'csv-writer';
import clipboardy from 'clipboardy';
import os from 'os';
import type { WalletResult, WalletAddress } from '../../types/wallet.js';
import type { OutputService, ConsoleOutputOptions, CompleteWalletDisplayOptions, TemplateOptions } from '../../types/services.js';
import type { ChainConfig, ResolvedChainConfig } from '../../types/chain.js';
import type { CryptoWalletError } from '../../types/errors.js';
import { OutputTemplates } from './OutputTemplates.js';
import { formatWalletAppsList } from './walletApps.js';
import {
  addressMatchesVanity,
  formatHighlightedAddress,
} from './walletDisplayHelpers.js';
import columnify from 'columnify';

export type { CompleteWalletDisplayOptions } from '../../types/services.js';

/**
 * Output service implementation
 */
export class OutputServiceImpl implements OutputService {
  private initialized = false;

  /**
   * Initialize the output service
   */
  async initialize(): Promise<void> {
    this.initialized = true;
  }

  /**
   * Cleanup service resources
   */
  async cleanup(): Promise<void> {
    this.initialized = false;
  }

  /**
   * Check if service is ready
   */
  isReady(): boolean {
    return this.initialized;
  }

  /**
   * Format wallet result for console output
   */
  formatConsoleOutput(result: WalletResult, options: ConsoleOutputOptions = {}): string {
    const {
      showGeek = false,
      showQr = false,
      useColors = true,
      showMnemonic = true,
      showPrivateKeys = true
    } = options;

    const output: string[] = [];

    // Add header with format information
    if (result.format) {
      const formatText = `Format: ${result.format}`;
      output.push(useColors ? chalk.cyan(formatText) : formatText);
      output.push('');
    }

    // Add beta/tested warnings
    if (result.beta) {
      const betaText = '⚠️  This chain is in BETA - use with caution';
      output.push(useColors ? chalk.yellow(betaText) : betaText);
      output.push('');
    }

    if (result.tested === false) {
      const untestedText = '⚠️  This chain implementation is not fully tested';
      output.push(useColors ? chalk.yellow(untestedText) : untestedText);
      output.push('');
    }

    // Add mnemonic if available and should be shown
    if (result.mnemonic && showMnemonic) {
      const mnemonicLabel = useColors ? chalk.bold('Mnemonic:') : 'Mnemonic:';
      const mnemonicValue = useColors ? chalk.green(result.mnemonic) : result.mnemonic;
      output.push(`${mnemonicLabel} ${mnemonicValue}`);
      output.push('');
    }

    // Add extended private key if available and geek mode is enabled
    if (result.privateExtendedKey && showGeek) {
      const xprivLabel = useColors ? chalk.bold('Extended Private Key:') : 'Extended Private Key:';
      const xprivValue = useColors ? chalk.gray(result.privateExtendedKey) : result.privateExtendedKey;
      output.push(`${xprivLabel} ${xprivValue}`);
      output.push('');
    }

    // Format addresses
    result.addresses.forEach((address, index) => {
      if (address.show === false) {
        return;
      }

      // Add title if available
      if (address.title) {
        const titleText = useColors ? chalk.bold.blue(address.title) : address.title;
        output.push(titleText);
      }

      // Address
      const addressLabel = result.addresses.length > 1 ? `Address ${address.index + 1}:` : 'Address:';
      const addressLabelFormatted = useColors ? chalk.bold(addressLabel) : addressLabel;
      const addressValue = useColors ? chalk.green(address.address) : address.address;
      output.push(`${addressLabelFormatted} ${addressValue}`);

      // Private key
      if (showPrivateKeys && address.privateKey !== undefined) {
        const privateKeyLabel = useColors ? chalk.bold('Private Key:') : 'Private Key:';
        const privateKeyValue = useColors ? chalk.red(address.privateKey) : address.privateKey;
        output.push(`${privateKeyLabel} ${privateKeyValue}`);
      }

      // Public key (if available and geek mode)
      if (address.publicKey && showGeek) {
        const publicKeyLabel = useColors ? chalk.bold('Public Key:') : 'Public Key:';
        const publicKeyValue = useColors ? chalk.gray(address.publicKey) : address.publicKey;
        output.push(`${publicKeyLabel} ${publicKeyValue}`);
      }

      // Extended public key (if available and geek mode)
      if (address.xpubKey && showGeek && address.xpubKey !== result.privateExtendedKey) {
        const xpubLabel = useColors ? chalk.bold('Extended Public Key:') : 'Extended Public Key:';
        const xpubValue = useColors ? chalk.gray(address.xpubKey) : address.xpubKey;
        output.push(`${xpubLabel} ${xpubValue}`);
      }

      // QR code for address
      if (showQr) {
        output.push('');
        const qrLabel = useColors ? chalk.bold('QR Code:') : 'QR Code:';
        output.push(qrLabel);
        const qrCode = this.generateQrCodeSync(address.address);
        output.push(qrCode);
      }

      // Add break line if specified
      if (address.breakLine || index < result.addresses.length - 1) {
        output.push('');
      }
    });

    return output.join('\n');
  }

  /**
   * Export wallet result to CSV file
   */
  async exportToCsv(result: WalletResult, filename: string): Promise<void> {
    if (!this.initialized) {
      throw new Error('OutputService not initialized');
    }
    if (!filename) {
      throw new Error('CSV output path must name a file');
    }

    const records = result.addresses.map(address => ({
      // Legacy titled address forms have no derivation index.
      index: address.title === undefined ? address.index : undefined,
      address: address.address,
      privateKey: address.privateKey,
    }));

    const stringifier = createObjectCsvStringifier({
      header: ['index', 'address', 'privateKey'].map(field => ({ id: field, title: field })),
    });
    const contents = (stringifier.getHeaderString() ?? '') + stringifier.stringifyRecords(records);

    // Preserve POSIX path segments, including ".." following a symbolic-link directory.
    let destination = filename;
    if (!isAbsolute(filename)) {
      destination = process.platform === 'win32'
        ? resolve(filename)
        : `${process.cwd()}${sep}${filename}`;
    }
    const existing = await lstat(destination).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    });
    if (existing?.isFile()) {
      await access(destination, constants.W_OK);
    } else if (existing && !existing.isDirectory()) {
      throw new Error('CSV output path must be a regular file');
    }

    // Replace the old file so any existing readers remain attached to the old contents.
    const stagingDirectory = await mkdtemp(`${dirname(destination)}${sep}.cw-csv-`);
    const stagingFile = `${stagingDirectory}${sep}wallet.csv`;
    try {
      await writeFile(stagingFile, contents, { flag: 'wx', mode: 0o600 });
      await rename(stagingFile, destination);
    } catch (error) {
      await rm(stagingFile, { force: true })
        .then(() => rmdir(stagingDirectory))
        .catch(() => undefined);
      throw error;
    }
    // The destination already contains the complete export.
    await rmdir(stagingDirectory).catch(() => undefined);
  }

  /**
   * Copy text to clipboard
   */
  async copyToClipboard(text: string): Promise<void> {
    if (!this.initialized) {
      throw new Error('OutputService not initialized');
    }

    try {
      await clipboardy.write(text);
    } catch (error) {
      throw new Error(`Failed to copy to clipboard: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate QR code for address (async version) with enhanced error handling
   */
  async generateQrCode(address: string): Promise<string> {
    if (!this.isQRCodeSupported()) {
      return 'QR code display not supported in this terminal';
    }
    if (!address.trim()) {
      throw new Error('Invalid address provided for QR code generation');
    }

    let output: string;
    try {
      output = this.generateSmallQrCode(address);
    } catch (error) {
      throw new Error(`QR code generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
    if (!output.trim()) {
      throw new Error('QR code generation produced no output');
    }
    return `${output}\n`;
  }

  /**
   * Generate QR code synchronously for console output.
   */
  private generateQrCodeSync(address: string): string {
    if (!this.isQRCodeSupported()) {
      return 'QR code display not supported in this terminal';
    }
    if (!address.trim()) {
      return 'Invalid address provided for QR code generation';
    }

    try {
      const output = this.generateSmallQrCode(address);
      return output ? `${output}\n` : 'QR code generation produced no output';
    } catch (error) {
      return `QR code generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }
  }

  private generateSmallQrCode(address: string): string {
    let output = '';
    qrcode.generate(address, { small: true }, (value) => {
      output = value;
    });
    return output;
  }

  /**
   * Format error message for display
   */
  formatError(error: Error): string {
    const errorMessage = error.message.length > 0 ? error.message : 'Unknown error occurred';
    return chalk.red(`❌ Error: ${errorMessage}`);
  }

  /**
   * Display comprehensive error with chain-specific handling and suggestions
   */
  displayError(error: Error, context?: { chainId?: string; operation?: string }): void {
    const { chainId, operation } = context ?? {};

    // Import error types dynamically to avoid circular dependencies
    import('../../types/errors.js').then(({ 
      ChainNotSupportedError, 
      InvalidMnemonicError, 
      WalletGenerationError,
      FormatNotSupportedError,
      InvalidConstraintError,
      ValidationError,
      TimeoutError,
      CryptographicError,
      isCryptoWalletError
    }) => {
      if (error instanceof ChainNotSupportedError) {
        this.displayChainNotSupportedError(error, chainId);
      } else if (error instanceof InvalidMnemonicError) {
        this.displayInvalidMnemonicError(error);
      } else if (error instanceof WalletGenerationError) {
        this.displayWalletGenerationError(error, chainId);
      } else if (error instanceof FormatNotSupportedError) {
        this.displayFormatNotSupportedError(error);
      } else if (error instanceof InvalidConstraintError) {
        this.displayInvalidConstraintError(error);
      } else if (error instanceof ValidationError) {
        this.displayValidationError(error);
      } else if (error instanceof TimeoutError) {
        this.displayTimeoutError(error);
      } else if (error instanceof CryptographicError) {
        this.displayCryptographicError(error);
      } else if (isCryptoWalletError(error)) {
        this.displayGenericCryptoWalletError(error, chainId, operation);
      } else {
        this.displayUnknownError(error, chainId, operation);
      }
    }).catch(() => {
      // Fallback if dynamic import fails
      this.displayUnknownError(error, chainId, operation);
    });
  }

  /**
   * Display chain not supported error with suggestions
   */
  private displayChainNotSupportedError(error: Error, chainId?: string): void {
    console.error(chalk.red(`❌  ${error.message}`));
    
    // Add helpful suggestions
    console.error(chalk.yellow(`💡  Use "cw --list" to see all supported chains`));
    
    if (chainId) {
      // Suggest common alternatives based on input
      const suggestions = this.getChainSuggestions(chainId);
      if (suggestions.length > 0) {
        console.error(chalk.yellow(`💡  Did you mean: ${suggestions.join(', ')}?`));
      }
    }
    
    console.error(chalk.gray(`📖  Visit our documentation for the complete list of supported blockchains`));
  }

  /**
   * Display invalid mnemonic error with recovery suggestions
   */
  private displayInvalidMnemonicError(error: Error): void {
    console.error(chalk.red(`❌  ${error.message}`));
    
    // Add recovery suggestions
    console.error(chalk.yellow(`💡  Generate a new mnemonic with: cw --mnemonic`));
    console.error(chalk.yellow(`💡  Ensure your mnemonic has 12, 15, 18, 21, or 24 words`));
    console.error(chalk.yellow(`💡  Check for typos - each word must be from the BIP39 wordlist`));
    console.error(chalk.gray(`📖  Learn more about mnemonic phrases: https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki`));
  }

  /**
   * Display wallet generation error with chain-specific suggestions
   */
  private displayWalletGenerationError(error: Error, chainId?: string): void {
    console.error(chalk.red(`❌  ${error.message}`));
    
    // Chain-specific suggestions
    if (chainId) {
      const chainSuggestions = this.getChainSpecificErrorSuggestions(chainId, error);
      chainSuggestions.forEach(suggestion => {
        console.error(chalk.yellow(`💡  ${suggestion}`));
      });
    }
    
    // General recovery suggestions
    console.error(chalk.yellow(`💡  Try generating without custom prefix/suffix first`));
    console.error(chalk.yellow(`💡  Reduce the number of threads if using multi-threading`));
    console.error(chalk.gray(`🔄  If the problem persists, please report this issue`));
  }

  /**
   * Display format not supported error with available formats
   */
  private displayFormatNotSupportedError(error: CryptoWalletError): void {
    console.error(chalk.red(`❌  ${error.message}`));
    
    const { availableFormats, chainId } = error.context ?? {};
    if (Array.isArray(availableFormats)) {
      console.error(chalk.yellow(`💡  Available formats: ${availableFormats.join(', ')}`));
      console.error(chalk.yellow(`💡  Use -f flag to specify format: cw -c ${chainId} -f <format>`));
    }
    
    console.error(chalk.gray(`📖  Some chains support multiple address formats for compatibility`));
  }

  /**
   * Display invalid constraint error with pattern examples
   */
  private displayInvalidConstraintError(error: CryptoWalletError): void {
    console.error(chalk.red(`❌  ${error.message}`));
    
    const { type, validPattern } = error.context ?? {};
    
    if (type && validPattern) {
      console.error(chalk.yellow(`💡  ${type} must match pattern: ${validPattern}`));
      
      // Provide examples based on constraint type
      if (type === 'prefix') {
        console.error(chalk.yellow(`💡  Example valid prefixes: "abc", "123", "test"`));
        console.error(chalk.yellow(`💡  Avoid special characters and ensure compatibility with the blockchain`));
      } else if (type === 'suffix') {
        console.error(chalk.yellow(`💡  Example valid suffixes: "xyz", "999", "end"`));
        console.error(chalk.yellow(`💡  Suffix generation may take longer than prefix generation`));
      }
    }
    
    console.error(chalk.gray(`⚡  Vanity address generation time increases exponentially with length`));
  }

  /**
   * Display validation error with field-specific suggestions
   */
  private displayValidationError(error: CryptoWalletError): void {
    console.error(chalk.red(`❌  ${error.message}`));
    
    const { field } = error.context ?? {};
    
    if (typeof field === 'string' && field) {
      const fieldSuggestions = this.getFieldValidationSuggestions(field);
      fieldSuggestions.forEach(suggestion => {
        console.error(chalk.yellow(`💡  ${suggestion}`));
      });
    }
    
    console.error(chalk.gray(`📋  Use --help to see all available options and their valid ranges`));
  }

  /**
   * Display timeout error with performance suggestions
   */
  private displayTimeoutError(error: CryptoWalletError): void {
    console.error(chalk.red(`❌  ${error.message}`));
    
    const { operation, timeoutMs } = error.context ?? {};
    
    if (typeof operation === 'string' && operation.includes('generation')) {
      console.error(chalk.yellow(`💡  Try using more threads: cw -t ${os.cpus().length - 1}`));
      console.error(chalk.yellow(`💡  Consider shorter prefix/suffix for faster generation`));
      console.error(chalk.yellow(`💡  Use case-insensitive matching to increase success rate`));
    }
    
    if (typeof timeoutMs === 'number' && timeoutMs) {
      const timeoutSeconds = Math.round(timeoutMs / 1000);
      console.error(chalk.gray(`⏱️  Operation timed out after ${timeoutSeconds} seconds`));
    }
    
    console.error(chalk.gray(`🚀  Vanity address generation can take a very long time for complex patterns`));
  }

  /**
   * Display cryptographic error with security suggestions
   */
  private displayCryptographicError(error: CryptoWalletError): void {
    console.error(chalk.red(`❌  ${error.message}`));
    
    const { operation } = error.context ?? {};
    
    console.error(chalk.yellow(`💡  Ensure you're using a secure environment for wallet generation`));
    
    if (typeof operation === 'string' && operation.includes('mnemonic')) {
      console.error(chalk.yellow(`💡  Try generating a new mnemonic phrase`));
    } else if (typeof operation === 'string' && operation.includes('key')) {
      console.error(chalk.yellow(`💡  Check that your system has sufficient entropy for key generation`));
    }
    
    console.error(chalk.red(`🔒  For security, avoid generating wallets on compromised systems`));
    console.error(chalk.gray(`🛡️  Consider using hardware wallets for high-value storage`));
  }

  /**
   * Display generic crypto wallet error with context
   */
  private displayGenericCryptoWalletError(error: CryptoWalletError, chainId?: string, operation?: string): void {
    console.error(chalk.red(`❌  ${error.message}`));
    
    if (error.code) {
      console.error(chalk.gray(`🔍  Error code: ${error.code}`));
    }
    
    // Context-specific suggestions
    if (chainId) {
      console.error(chalk.yellow(`💡  Try with a different chain to isolate the issue`));
    }
    
    if (operation) {
      console.error(chalk.yellow(`💡  The error occurred during: ${operation}`));
    }
    
    console.error(chalk.gray(`📞  If this error persists, please report it with the error code`));
  }

  /**
   * Display unknown error with general recovery suggestions
   */
  private displayUnknownError(error: Error, chainId?: string, operation?: string): void {
    console.error(chalk.red(`❌  Unexpected error: ${error.message}`));
    
    if (error.stack && process.env['NODE_ENV'] === 'development') {
      console.error(chalk.gray(`🔍  Stack trace: ${error.stack}`));
    }
    
    // General recovery suggestions
    console.error(chalk.yellow(`💡  Try running the command again`));
    console.error(chalk.yellow(`💡  Check your internet connection if using network features`));
    console.error(chalk.yellow(`💡  Ensure you have sufficient disk space and memory`));
    
    if (chainId) {
      console.error(chalk.yellow(`💡  Try with a different blockchain: cw --list`));
    }
    
    if (operation) {
      console.error(chalk.gray(`⚙️  Error occurred during: ${operation}`));
    }
    
    console.error(chalk.gray(`🐛  Please report this issue if it continues to occur`));
  }

  /**
   * Get chain-specific error suggestions
   */
  private getChainSpecificErrorSuggestions(chainId: string, error: Error): string[] {
    const suggestions: string[] = [];
    
    switch (chainId.toUpperCase()) {
      case 'BTC':
      case 'LTC':
      case 'DOGE':
        suggestions.push('Try different address formats: legacy, segwit, bech32, taproot');
        suggestions.push('Bitcoin-like chains may require specific derivation paths');
        break;
        
      case 'ETH':
      case 'BNB':
      case 'MATIC':
        suggestions.push('EVM chains use the same address format - try without custom format');
        suggestions.push('Ensure your mnemonic is compatible with Ethereum derivation');
        break;
        
      case 'SOL':
        suggestions.push('Solana uses Ed25519 keys - some mnemonics may not be compatible');
        suggestions.push('Try generating without custom constraints first');
        break;
        
      case 'ADA':
        suggestions.push('Cardano uses a unique address format - avoid custom formats');
        suggestions.push('Ensure sufficient entropy for Cardano key generation');
        break;
        
      case 'XRP':
        suggestions.push('Ripple addresses require activation - this is normal');
        suggestions.push('XRP addresses start with "r" - adjust prefix accordingly');
        break;
        
      case 'XLM':
        suggestions.push('Stellar addresses start with "G" - adjust prefix accordingly');
        suggestions.push('Stellar uses Ed25519 signatures like Solana');
        break;
        
      default:
        suggestions.push('Check if this chain supports the requested features');
        suggestions.push('Some chains have specific requirements for address generation');
        break;
    }
    
    // Add error-specific suggestions
    if (error.message?.includes('timeout')) {
      suggestions.push('This chain may require more time for vanity generation');
    }
    
    if (error.message?.includes('format')) {
      suggestions.push('Check available formats with: cw -c ' + chainId + ' --help');
    }
    
    return suggestions;
  }

  /**
   * Get field validation suggestions
   */
  private getFieldValidationSuggestions(field: string): string[] {
    const suggestions: string[] = [];
    
    switch (field) {
      case 'threads':
        suggestions.push(`Use 1-${os.cpus().length} threads (you have ${os.cpus().length} CPU cores)`);
        suggestions.push('More threads = faster vanity generation but higher CPU usage');
        break;
        
      case 'number':
      case 'numberOfAddresses':
        suggestions.push('Use 1-100 addresses per generation for optimal performance');
        suggestions.push('Large numbers of addresses may take significant time');
        break;
        
      case 'prefix':
        suggestions.push('Keep prefixes short (1-6 characters) for reasonable generation time');
        suggestions.push('Longer prefixes increase generation time exponentially');
        break;
        
      case 'suffix':
        suggestions.push('Keep suffixes short (1-4 characters) for reasonable generation time');
        suggestions.push('Suffix generation is typically slower than prefix generation');
        break;
        
      case 'mnemonic':
        suggestions.push('Use 12, 15, 18, 21, or 24 word mnemonic phrases');
        suggestions.push('Ensure all words are from the BIP39 wordlist');
        break;
        
      case 'format':
        suggestions.push('Use --list-formats to see available formats for your chain');
        suggestions.push('Not all chains support multiple formats');
        break;
        
      default:
        suggestions.push(`Check the valid range for ${field} in the documentation`);
        break;
    }
    
    return suggestions;
  }

  /**
   * Get chain name suggestions for typos
   */
  private getChainSuggestions(input: string): string[] {
    const commonChains = ['BTC', 'ETH', 'BNB', 'SOL', 'ADA', 'XRP', 'XLM', 'LTC', 'DOGE', 'TRX'];
    const inputUpper = input.toUpperCase();
    
    // Find chains that start with the same letter or are similar
    return commonChains.filter(chain => {
      return chain.startsWith(inputUpper.charAt(0)) || 
             inputUpper.startsWith(chain.charAt(0)) ||
             this.levenshteinDistance(inputUpper, chain) <= 2;
    }).slice(0, 3);
  }

  /**
   * Calculate Levenshtein distance for string similarity
   */
  private levenshteinDistance(str1: string, str2: string): number {
    let previous = Array.from({ length: str1.length + 1 }, (_, index) => index);

    for (let row = 0; row < str2.length; row++) {
      const current = [row + 1];
      for (let col = 0; col < str1.length; col++) {
        const indicator = str1[col] === str2[row] ? 0 : 1;
        current.push(Math.min(
          (current[col] ?? 0) + 1,
          (previous[col + 1] ?? 0) + 1,
          (previous[col] ?? 0) + indicator
        ));
      }
      previous = current;
    }

    return previous[str1.length] ?? 0;
  }

  /**
   * Format success message
   */
  formatSuccess(message: string): string {
    return chalk.green(`✅ ${message}`);
  }

  /**
   * Format warning message
   */
  formatWarning(message: string): string {
    return chalk.yellow(`⚠️  ${message}`);
  }

  /**
   * Format info message
   */
  formatInfo(message: string): string {
    return chalk.blue(`ℹ️  ${message}`);
  }

  /**
   * Create a formatted table for multiple addresses
   */
  formatAddressTable(addresses: WalletAddress[], options: { showPrivateKeys?: boolean; showPublicKeys?: boolean } = {}): string {
    const { showPrivateKeys = true, showPublicKeys = false } = options;
    
    if (addresses.length === 0) {
      return 'No addresses to display';
    }

    const rows: string[] = [];
    
    // Header
    const headers = ['Index', 'Address'];
    if (showPrivateKeys) headers.push('Private Key');
    if (showPublicKeys) headers.push('Public Key');
    
    const headerRow = headers.map(h => chalk.bold(h)).join(' | ');
    rows.push(headerRow);
    rows.push('-'.repeat(headerRow.length));

    // Data rows
    addresses.forEach(address => {
      const row = [
        (address.index + 1).toString(),
        address.address
      ];
      
      if (showPrivateKeys) {
        row.push(address.privateKey ?? '');
      }
      
      if (showPublicKeys && address.publicKey) {
        row.push(address.publicKey);
      }
      
      rows.push(row.join(' | '));
    });

    return rows.join('\n');
  }

  /**
   * Format wallet result for clipboard (simple text format)
   */
  formatForClipboard(result: WalletResult, options: { includePrivateKeys?: boolean; includeMnemonic?: boolean } = {}): string {
    const { includePrivateKeys = true, includeMnemonic = true } = options;
    const lines: string[] = [];

    if (result.mnemonic && includeMnemonic) {
      lines.push(`Mnemonic: ${result.mnemonic}`);
      lines.push('');
    }

    result.addresses.forEach((address, index) => {
      if (result.addresses.length > 1) {
        lines.push(`Address ${index + 1}:`);
      }
      
      lines.push(`Address: ${address.address}`);
      
      if (includePrivateKeys && address.privateKey !== undefined) {
        lines.push(`Private Key: ${address.privateKey}`);
      }
      
      if (index < result.addresses.length - 1) {
        lines.push('');
      }
    });

    return lines.join('\n');
  }

  /**
   * Display complete wallet result with proper formatting and emojis
   */
  displayWalletResult(result: WalletResult, options: { showQR?: boolean; chainTitle?: string; format?: string } = {}): void {
    const { showQR = false, chainTitle = 'Wallet', format } = options;

    // Display header
    console.log(OutputTemplates.getWalletHeader(chainTitle, format));
    console.log('');

    // Display mnemonic if available
    if (result.mnemonic) {
      this.displayMnemonic(result.mnemonic);
      console.log('');
    }

    // Display addresses
    this.displayWalletAddresses(result.addresses, { showQR });

    // Display beta/tested warnings
    if (result.beta) {
      console.log(chalk.yellow('⚠️  This chain is in BETA - use with caution'));
      console.log('');
    }

    if (result.tested === false) {
      console.log(chalk.yellow('⚠️  This chain implementation is not fully tested'));
      console.log('');
    }
  }

  /**
   * Display mnemonic with proper emoji formatting
   */
  displayMnemonic(mnemonic: string): void {
    console.log(`📄  ${mnemonic}`);
  }

  /**
   * Display wallet addresses with proper emoji formatting
   */
  displayWalletAddresses(addresses: WalletAddress[], options: { showQR?: boolean } = {}): void {
    const { showQR = false } = options;

    addresses.forEach((address, index) => {
      if (address.show === false) {
        return;
      }

      // Display title if available
      if (address.title) {
        console.log(chalk.bold.blue(address.title));
      }

      // Display address with emoji (plain text, matching master)
      const addressLabel = addresses.length > 1 ? `👛  Address ${address.index + 1}:` : '👛  ';
      console.log(`${addressLabel}${address.address}`);

      // Display private key
      if (address.privateKey !== undefined) {
        this.displayPrivateKey(address.privateKey);
      }

      // Display public key if available
      if (address.publicKey) {
        console.log(chalk.bold('🔓  Public Key: ') + chalk.gray(address.publicKey));
      }

      // Display extended public key if available
      if (address.xpubKey) {
        console.log(chalk.bold('🔗  Extended Public Key: ') + chalk.gray(address.xpubKey));
      }

      // Display QR code if requested
      if (showQR) {
        console.log('');
        console.log(chalk.bold('📱  QR Code:'));
        this.displayQRCode(address.address);
      }

      // Add break line if specified or between addresses
      if (address.breakLine || index < addresses.length - 1) {
        console.log('');
      }
    });
  }

  /**
   * Display private key with proper emoji formatting
   */
  displayPrivateKey(privateKey: string): void {
    console.log(`🔑  ${privateKey}`);
  }

  /**
   * Display QR code for an address with enhanced error handling
   */
  displayQRCode(address: string): void {
    try {
      // Check if terminal supports QR code display
      if (!this.isQRCodeSupported()) {
        console.log(chalk.yellow('⚠️  QR code display not supported in this terminal'));
        console.log(chalk.gray(`    Address: ${address}`));
        return;
      }

      // Validate address
      if (!address || address.trim().length === 0) {
        console.log(chalk.red('❌  Invalid address provided for QR code generation'));
        return;
      }

      // Generate and display QR code
      qrcode.generate(address, { small: true });
    } catch {
      // Display error with fallback message
      console.log(chalk.red('❌  Failed to generate QR code'));
      console.log(chalk.gray(`    Address: ${address}`));
      console.log(chalk.yellow('💡  You can manually create a QR code using the address above'));
    }
  }

  /**
   * Display QR codes for multiple addresses
   */
  displayQRCodesForAddresses(addresses: WalletAddress[]): void {
    if (!addresses || addresses.length === 0) {
      console.log(chalk.yellow('⚠️  No addresses provided for QR code generation'));
      return;
    }

    // Check if terminal supports QR code display
    if (!this.isQRCodeSupported()) {
      console.log(chalk.yellow('⚠️  QR code display not supported in this terminal'));
      addresses.forEach((address, index) => {
        if (address.show !== false) {
          const label = addresses.length > 1 ? `Address ${index + 1}` : 'Address';
          console.log(chalk.gray(`    ${label}: ${address.address}`));
        }
      });
      return;
    }

    // Display QR codes for each address
    addresses.forEach((address, index) => {
      if (address.show === false) {
        return;
      }

      console.log('');
      const label = addresses.length > 1 ? `📱  QR Code for Address ${index + 1}:` : '📱  QR Code:';
      console.log(chalk.bold(label));
      
      try {
        qrcode.generate(address.address, { small: true });
      } catch {
        console.log(chalk.red('❌  Failed to generate QR code'));
        console.log(chalk.gray(`    Address: ${address.address}`));
        console.log(chalk.yellow('💡  You can manually create a QR code using the address above'));
      }
    });
  }

  /**
   * Check if terminal supports QR code display
   */
  private isQRCodeSupported(): boolean {
    // Check if we're in a terminal environment
    if (!process.stdout.isTTY) {
      return false;
    }

    // Check terminal capabilities
    const term = process.env['TERM'] ?? '';
    const termProgram = process.env['TERM_PROGRAM'] ?? '';
    
    // Known terminals that support QR codes well
    const supportedTerminals = [
      'xterm',
      'xterm-256color',
      'screen',
      'tmux',
      'iTerm.app',
      'Terminal.app',
      'vscode'
    ];

    return supportedTerminals.some(supported => 
      term.includes(supported) || termProgram.includes(supported)
    );
  }

  /**
   * Display thread information during wallet generation
   */
  displayThreadInfo(usedThreads: number, totalThreads: number): void {
    const availableThreads = Math.max(1, totalThreads - 1);
    const grayHint = chalk.gray(
      `(pass "-t ${availableThreads}" to use all available threads)`
    );
    if (usedThreads === 1) {
      console.log(
        chalk.cyan('🐢  Using only 1 thread to generate a wallet, this might take a while...'),
        grayHint
      );
      return;
    }
    console.log(
      chalk.cyan(`⚡  Using ${usedThreads}/${totalThreads} threads to generate a wallet...`),
      grayHint
    );
  }

  /**
   * Check if multi-threading should be used based on options
   */
  shouldUseMultiThreading(options: { prefix?: string; suffix?: string; threads?: number }): boolean {
    return Boolean(options.prefix) || Boolean(options.suffix) || (options.threads ?? 0) > 1;
  }

  /**
   * Calculate optimal thread count for generation
   */
  calculateOptimalThreadCount(requestedThreads?: number, availableThreads?: number): number {
    const totalThreads = availableThreads === undefined || availableThreads === 0
      ? os.cpus().length
      : availableThreads;
    
    if (requestedThreads !== undefined) {
      return Math.min(requestedThreads, totalThreads);
    }
    
    // Use all available threads minus one for system responsiveness
    return Math.max(1, totalThreads - 1);
  }

  /**
   * Display chain-specific contextual information
   */
  displayChainInfo(chainConfig: ChainConfig, format?: string, options: TemplateOptions = {}): void {
    const chainInfo = OutputTemplates.getChainInfo(chainConfig, format, options);
    console.log(chainInfo);
  }

  /**
   * Display wallet application compatibility (master greenBright line)
   */
  displayUsageInstructions(chainConfig: ChainConfig): void {
    if (!chainConfig.apps?.length) {
      return;
    }
    const appsString = formatWalletAppsList(chainConfig.apps);
    console.log(chalk.greenBright(`💾  You can import this wallet into ${appsString}`));
  }

  /**
   * Mnemonic-only command output (master Method._mnemonic)
   */
  displayMnemonicGeneration(mnemonic: string, wordCount: number, copy?: boolean): void {
    console.log(
      `✨  ${chalk.green('Done!')} ${chalk.blueBright(
        `Here is your randomly generated ${wordCount} words mnemonic string:`
      )}\n`
    );
    console.log(`📄  ${mnemonic}`);
    if (copy) {
      clipboardy.writeSync(mnemonic);
      console.log(`📋  ${chalk.green('Mnemonic copied to your clipboard!')}`);
    }
    console.log();
    console.log(
      chalk.greenBright(
        '💾  You can import it into your favorite wallet app or use it to generate a wallet with "-m" flag'
      )
    );
    console.log();
    console.log(
      chalk.blueBright(
        '🙏  Consider supporting this project - check donations options with: cw --donate'
      )
    );
  }

  /**
   * Chain list (master Method._list)
   */
  displayChainList(chains: Array<{ id: string; title: string }>): void {
    console.log('🔠  All supported chains & tickers:\n');
    const cryptos: Record<string, string> = {};
    for (const chain of [...chains].sort((a, b) => a.id.localeCompare(b.id, 'en'))) {
      if (!chain.title || chain.id === 'EVM') {
        continue;
      }
      cryptos[chalk.blue(chain.id)] = chain.title;
    }
    console.log(
      columnify(cryptos, {
        showHeaders: false,
        columnSplitter: ' - ',
      })
    );
    console.log();
    console.log('ℹ️   Use flag "-c TICKER" to select specific chain or ticker');
  }

  /**
   * Export to CSV and print the master-style result message.
   */
  async exportToCsvWithMasterMessage(
    result: WalletResult,
    baseFilename: string,
    hadConsoleOutput: boolean
  ): Promise<boolean> {
    const base = baseFilename.split('.')[0] ?? '';
    const filename = base.length > 0 ? base : 'cw-output';
    const prefix = hadConsoleOutput ? '\n' : '';
    try {
      await this.exportToCsv(result, `${filename}.csv`);
    } catch {
      console.log(`${prefix}⛔️  ${chalk.red('Error: failed to generate a file')}`);
      return false;
    }
    console.log(
      `${prefix}🟠  ${chalk.yellow(
        "Don't forget to save the data above manually, because it is not in the output file"
      )} \n✨  ${chalk.green('Done!')} ${chalk.blueBright(
        `The output successfully saved into "./${filename}.csv" file`
      )}`
    );
    return true;
  }

  /**
   * Display donation information with proper formatting
   */
  displayDonationInfo(options: TemplateOptions = {}): void {
    const donationInfo = OutputTemplates.getDonationInfo(options);
    console.log(donationInfo);
  }

  /**
   * Display comprehensive contextual information for a wallet
   */
  displayContextualInfo(chainConfig: ChainConfig, format?: string, options: TemplateOptions = {}): void {
    console.log('');
    this.displayChainInfo(chainConfig, format, options);
    this.displayUsageInstructions(chainConfig);
    console.log('');
    this.displayDonationInfo(options);
  }

  /**
   * Display QR code with master label and padding
   */
  displayQrCodeMaster(address: string): void {
    console.log('📷 QR code for the wallet address:');
    qrcode.generate(address, { small: true }, (qrcodeStr: string) => {
      const padded = qrcodeStr
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n');
      console.log(padded);
    });
  }

  /**
   * Display format-specific information when multiple formats are available
   */
  displayFormatInfo(chainConfig: ChainConfig, _currentFormat?: string, options: TemplateOptions = {}): void {
    if (!chainConfig.formats || Object.keys(chainConfig.formats).length <= 1) {
      return;
    }

    const { useColors = true, useEmojis = true } = options;
    const emoji = useEmojis ? '*️⃣   ' : '';
    const formatNames = Object.keys(chainConfig.formats);
    const formatsColored = useColors
      ? formatNames.map((name) => chalk.blue(name)).join(', ')
      : formatNames.join(', ');

    let message = `${emoji}You can create different wallet formats: ${formatsColored} (use it with `;
    message += useColors ? `${chalk.white('-f')} flag)` : '-f flag)';

    console.log(useColors ? chalk.yellow(message) : message);
  }

  /**
   * Display activation requirements if chain requires activation
   */
  displayActivationInfo(chainConfig: ChainConfig): void {
    if (!chainConfig.requiresActivation) {
      return;
    }
    console.log(
      chalk.blue(
        `💎  ${chainConfig.title} (${chainConfig.network}) requires wallet activation in order to use it (just make a small value transaction to itself)`
      )
    );
  }

  /**
   * Display comprehensive wallet information (master Method._wallet parity)
   */
  displayCompleteWalletInfo(
    result: WalletResult,
    chainConfig: ResolvedChainConfig,
    options: CompleteWalletDisplayOptions = {}
  ): boolean {
    const {
      chainId,
      showQR = false,
      format = result.format,
      geek = false,
      copy = false,
      numberOfAddresses,
      prefix,
      suffix,
      prefixSupported = true,
      suffixSupported = true,
      mnemonicRequested = false,
      displayAsText = true,
      templateOptions = {},
    } = options;

    const chainTitle = chainId ?? chainConfig.title;
    const headingFormat = chainConfig.network === 'TON' ? undefined : format;
    const chainFullName = headingFormat ? `${chainTitle} (${headingFormat})` : chainTitle;
    const prefixFound = Boolean(prefix && prefixSupported && result.prefixMatches?.length);
    const suffixFound = Boolean(suffix && suffixSupported && result.suffixMatches?.length);

    if (prefix && !prefixFound) {
      console.log(`😢  ${chalk.yellow(`Sorry, ${chainFullName} does not support prefix yet...`)}`);
    }
    if (suffix && !suffixFound) {
      console.log(`😢  ${chalk.yellow(`Sorry, ${chainFullName} does not support suffix yet...`)}`);
    }
    if (mnemonicRequested && !result.mnemonic && !result.error) {
      console.log(`😢  ${chalk.yellow(`Sorry, ${chainFullName} does not support mnemonic yet...`)}`);
    }

    if (displayAsText) {
      console.log(OutputTemplates.getWalletHeader(chainTitle, headingFormat, templateOptions, {
        prefix: prefixFound ? prefix : undefined,
        suffix: suffixFound ? suffix : undefined,
      }));
      console.log();
      if (showQR && (numberOfAddresses ?? 1) === 1 && result.addresses[0]) {
        this.displayQrCodeMaster(result.addresses[0].address);
      } else if (showQR && numberOfAddresses !== undefined && numberOfAddresses !== 1) {
        console.log("ℹ️   It's not supported to display QR code for multiple wallets yet");
        console.log();
      }
    }

    const showExtendedKey = Boolean(geek && result.privateExtendedKey);
    if (showExtendedKey) {
      console.log(`🔐  ${result.privateExtendedKey}`);
    }
    if (result.mnemonic) {
      console.log(`📄  ${result.mnemonic}`);
    }

    if (!displayAsText) {
      return showExtendedKey || Boolean(result.mnemonic);
    }

    const startsWithSymbols = chainConfig.startsWith.split('|');
    const showAllAddresses = !prefixFound && !suffixFound;

    let emptyLineAdded = false;
    for (const [position, item] of result.addresses.entries()) {
      const { prefixMatch, suffixMatch } = addressMatchesVanity(
        item.address,
        result.prefixMatches,
        result.suffixMatches,
        prefixFound ? prefix : undefined,
        suffixFound ? suffix : undefined
      );
      const showKey = showAllAddresses || position === 0 || prefixMatch || suffixMatch;

      if (result.addresses.length > 1) {
        if (item.title === undefined && showKey) {
          console.log();
          console.log(`🆔  ${item.index}`);
          emptyLineAdded = true;
        }
        if (item.breakLine) {
          console.log();
          emptyLineAdded = true;
        }
        if (item.title) {
          if (!emptyLineAdded) {
            console.log();
            emptyLineAdded = true;
          }
          console.log(`🏷   ${item.title}`);
        }
      }

      if (showKey || item.show === true) {
        const displayedAddress = formatHighlightedAddress(item.address, {
          prefix: prefixMatch ? prefix : undefined,
          suffix: suffixMatch ? suffix : undefined,
          startsWithSymbols,
        });
        console.log(`👛  ${displayedAddress ?? item.address}`);
      }

      const publicKey = item.publicKey ?? item.xpubKey;
      // Wallet generators may expose public keys to the SDK. Legacy cw does not render them.
      if (chainId === undefined && publicKey !== undefined && publicKey !== result.privateExtendedKey) {
        console.log(`🗝️   ${publicKey}`);
      }
      if (item.privateKey !== undefined && showKey) {
        const privateKey = chainId === 'ONE' && !/^0x/i.test(item.privateKey)
          ? `0x${item.privateKey}`
          : item.privateKey;
        console.log(`🔑  ${privateKey}`);
      }
      if (copy && result.mnemonic && position === 0) {
        clipboardy.writeSync(result.mnemonic);
        console.log(`📋  ${chalk.green('Mnemonic copied to your clipboard!')}`);
      }
    }

    if (result.tested === false) {
      console.log();
      console.log(chalk.red('‼️   This wallet generation method is not tested yet, use it at your own risk'));
    }
    if (chainConfig.beta || result.beta) {
      console.log();
      console.log(chalk.yellow(
        '🔶  This wallet generation method is in Beta - not all features are available and not everything was tested yet'
      ));
    }

    const derivationPath = chainConfig.path;
    if (geek && derivationPath) {
      console.log();
      console.log(`🗂   wallet address path: ${derivationPath}'/0'/0/ID`);
    }

    if (chainConfig.formats || chainConfig.network === 'EVM' || chainConfig.apps || result.tested !== undefined) {
      console.log();
    }
    if (result.attempts !== undefined && result.attempts > 1 && geek) {
      console.log(`*️⃣   It took ${result.attempts} attempts to generate a wallet`);
      console.log();
    }

    this.displayActivationInfo(chainConfig);
    this.displayFormatInfo(chainConfig, format, templateOptions);
    if (chainConfig.network === 'EVM') {
      console.log(chalk.blue('🆒  You can use this wallet for Ethereum, Base or any other L1/L2/L3 chain (EVM compatible)'));
    }
    this.displayUsageInstructions(chainConfig);
    console.log();
    this.displayDonationInfo(templateOptions);
    return true;
  }
}
