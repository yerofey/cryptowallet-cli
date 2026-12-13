/**
 * Output templates for consistent formatting across the CLI
 * Provides reusable formatting templates for wallet display
 */

import chalk from 'chalk';
import type { ChainConfig } from '../../types/chain.js';
import type { TemplateOptions } from '../../types/services.js';

export type { TemplateOptions } from '../../types/services.js';

/**
 * Reusable output templates for consistent CLI formatting
 */
export class OutputTemplates {
  /**
   * Get formatted wallet header (matches master Method._wallet: green Done! + blueBright subtitle)
   */
  static getWalletHeader(
    chainTitle: string,
    format?: string,
    options: TemplateOptions = {},
    vanity?: { prefix?: string; suffix?: string }
  ): string {
    const { useColors = true, useEmojis = true } = options;
    const formatText = format ? ` (${format})` : '';
    const emoji = useEmojis ? '✨  ' : '';

    let subtitle: string;
    if (vanity?.prefix && vanity?.suffix) {
      subtitle = `Here is your brand new ${chainTitle}${formatText} wallet with "${vanity.prefix}" prefix and "${vanity.suffix}" suffix:`;
    } else if (vanity?.prefix) {
      subtitle = `Here is your brand new ${chainTitle}${formatText} wallet with "${vanity.prefix}" prefix:`;
    } else if (vanity?.suffix) {
      subtitle = `Here is your brand new ${chainTitle}${formatText} wallet with "${vanity.suffix}" suffix:`;
    } else {
      subtitle = `Here is your brand new ${chainTitle}${formatText} wallet:`;
    }

    const donePart = useColors ? chalk.green('Done!') : 'Done!';
    const subtitlePart = useColors ? chalk.blueBright(subtitle) : subtitle;
    return `${emoji}${donePart} ${subtitlePart}`;
  }

  /**
   * Get formatted mnemonic display
   */
  static getMnemonicDisplay(mnemonic: string, options: TemplateOptions = {}): string {
    const { useEmojis = true } = options;
    const emoji = useEmojis ? '📄  ' : 'Mnemonic: ';
    return `${emoji}${mnemonic}`;
  }

  /**
   * Get formatted address display
   */
  static getAddressDisplay(address: string, index?: number, options: TemplateOptions = {}): string {
    const { useEmojis = true } = options;
    const emoji = useEmojis ? '👛  ' : 'Address: ';
    const indexText = index !== undefined ? `Address ${index + 1}: ` : '';
    const label = useEmojis ? `${emoji}${indexText}` : 'Address: ';
    return `${label}${address}`;
  }

  /**
   * Get formatted private key display
   */
  static getPrivateKeyDisplay(privateKey: string, options: TemplateOptions = {}): string {
    const { useEmojis = true } = options;
    const emoji = useEmojis ? '🔑  ' : 'Private Key: ';
    return `${emoji}${privateKey}`;
  }

  /**
   * Get formatted thread information
   */
  static getThreadInfo(usedThreads: number, totalThreads: number, options: TemplateOptions = {}): string {
    const { useColors = true, useEmojis = true } = options;
    const emoji = useEmojis ? '⚡  ' : '';
    const suggestion = usedThreads < totalThreads - 1 ? 
      ` (pass "-t ${totalThreads - 1}" to use all available threads)` : '';
    const text = `${emoji}Using ${usedThreads}/${totalThreads} threads to generate a wallet...${suggestion}`;
    
    return useColors ? chalk.cyan(text) : text;
  }

  /**
   * Get formatted chain information based on network type
   */
  static getChainInfo(chainConfig: ChainConfig, _format?: string, options: TemplateOptions = {}): string {
    const { useColors = true, useEmojis = true } = options;
    const emoji = useEmojis ? '🆒  ' : '';
    
    let infoText = '';
    
    switch (chainConfig.network) {
      case 'EVM':
        infoText = `${emoji}You can use this wallet for Ethereum, Base or any other L1/L2/L3 chain (EVM compatible)`;
        break;
      case 'Bitcoin-like':
      case undefined: // Bitcoin and similar chains might not have network property
        if (chainConfig.formats && Object.keys(chainConfig.formats).length > 1) {
          const formatList = Object.keys(chainConfig.formats).join(', ');
          infoText = `${emoji}You can create different wallet formats: ${formatList} (use it with -f flag)`;
        } else {
          infoText = `${emoji}You can use this wallet for ${chainConfig.title} network`;
        }
        break;
      default:
        infoText = `${emoji}You can use this wallet for ${chainConfig.title} network`;
        break;
    }
    
    return useColors ? chalk.blue(infoText) : infoText;
  }

  /**
   * Get formatted usage instructions for wallet applications
   */
  static getUsageInstructions(chainConfig: ChainConfig, options: TemplateOptions = {}): string {
    const { useColors = true, useEmojis = true } = options;
    const emoji = useEmojis ? '💾  ' : '';
    
    let appList = 'any compatible wallet app';
    if (chainConfig.apps && chainConfig.apps.length > 0) {
      // Capitalize app names for better display
      const formattedApps = chainConfig.apps.map(app => {
        switch (app.toLowerCase()) {
          case 'metamask': return 'MetaMask';
          case 'trustwallet': return 'Trust Wallet';
          case 'phantom': return 'Phantom';
          case 'ledger': return 'Ledger';
          case 'exodus': return 'Exodus';
          case 'electrum': return 'Electrum';
          default: return app.charAt(0).toUpperCase() + app.slice(1);
        }
      });
      appList = formattedApps.join(', ');
    }
    
    const text = `${emoji}You can import this wallet into ${appList} (either using mnemonic or private key)`;
    return useColors ? chalk.greenBright(text) : text;
  }

  /**
   * Get formatted donation information
   */
  static getDonationInfo(options: TemplateOptions = {}): string {
    const { useColors = true, useEmojis = true } = options;
    const emoji = useEmojis ? '🙏  ' : '';
    const text = `${emoji}Consider supporting this project - check donations options with: cw --donate`;
    
    return useColors ? chalk.blueBright(text) : text;
  }

  /**
   * Get formatted error message
   */
  static getErrorMessage(message: string, options: TemplateOptions = {}): string {
    const { useColors = true, useEmojis = true } = options;
    const emoji = useEmojis ? '❌  ' : 'Error: ';
    const text = `${emoji}${message}`;
    
    return useColors ? chalk.red(text) : text;
  }

  /**
   * Get formatted warning message
   */
  static getWarningMessage(message: string, options: TemplateOptions = {}): string {
    const { useColors = true, useEmojis = true } = options;
    const emoji = useEmojis ? '⚠️  ' : 'Warning: ';
    const text = `${emoji}${message}`;
    
    return useColors ? chalk.yellow(text) : text;
  }

  /**
   * Get formatted success message
   */
  static getSuccessMessage(message: string, options: TemplateOptions = {}): string {
    const { useColors = true, useEmojis = true } = options;
    const emoji = useEmojis ? '✅  ' : '';
    const text = `${emoji}${message}`;
    
    return useColors ? chalk.green(text) : text;
  }

  /**
   * Get formatted info message
   */
  static getInfoMessage(message: string, options: TemplateOptions = {}): string {
    const { useColors = true, useEmojis = true } = options;
    const emoji = useEmojis ? 'ℹ️  ' : 'Info: ';
    const text = `${emoji}${message}`;
    
    return useColors ? chalk.blue(text) : text;
  }

  /**
   * Get formatted beta warning
   */
  static getBetaWarning(options: TemplateOptions = {}): string {
    const { useColors = true, useEmojis = true } = options;
    const emoji = useEmojis ? '⚠️  ' : 'Warning: ';
    const text = `${emoji}This chain is in BETA - use with caution`;
    
    return useColors ? chalk.yellow(text) : text;
  }

  /**
   * Get formatted untested warning
   */
  static getUntestedWarning(options: TemplateOptions = {}): string {
    const { useColors = true, useEmojis = true } = options;
    const emoji = useEmojis ? '⚠️  ' : 'Warning: ';
    const text = `${emoji}This chain implementation is not fully tested`;
    
    return useColors ? chalk.yellow(text) : text;
  }

  /**
   * Get formatted QR code header
   */
  static getQRCodeHeader(options: TemplateOptions = {}): string {
    const { useColors = true, useEmojis = true } = options;
    const emoji = useEmojis ? '📱  ' : '';
    const text = `${emoji}QR Code:`;
    
    return useColors ? chalk.bold(text) : text;
  }

  /**
   * Get formatted format information
   */
  static getFormatInfo(format: string, options: TemplateOptions = {}): string {
    const { useColors = true } = options;
    const text = `Format: ${format}`;
    
    return useColors ? chalk.cyan(text) : text;
  }
}
