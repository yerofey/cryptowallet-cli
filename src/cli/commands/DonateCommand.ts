/**
 * Donate Command
 * Displays donation information and addresses
 */

import type { 
  ParsedCliOptions, 
  CommandResult, 
  CliValidationResult 
} from '../../types/cli.js';

import { BaseCommand } from './BaseCommand.js';

/**
 * Donation address information
 */
interface DonationAddress {
  chain: string;
  symbol: string;
  address: string;
  network?: string;
  qrCode?: string;
}

/**
 * Command for displaying donation information
 */
export class DonateCommand extends BaseCommand {
  private readonly donationAddresses: DonationAddress[] = [
    { chain: 'Tether', symbol: 'USDT', address: 'TCW9eaRWjpivZvnZ5DwgbWxPRpoZNWbuPe', network: 'TRON (TRC20)' },
    { chain: 'Bitcoin', symbol: 'BTC', address: 'bc1qcwamquntxshqsjcra6vryftrfd9z57j02g3ywq', network: 'Bitcoin' },
    { chain: 'Ethereum', symbol: 'ETH', address: '0xe3e3ed78d9f8A935a9a0fCE2a7305F2f5DBabAD8', network: 'Ethereum' },
    { chain: 'Solana', symbol: 'SOL', address: 'CWsbNQRxNzAasLd2zfwkEkbBZXKxfoxva14pe8wawUju', network: 'Solana' },
    { chain: 'Sui', symbol: 'SUI', address: '0x1b27883fefacd14a19df37f2fc2e9fa1ccbf03823413f5edc315c164ef90a4f3', network: 'Sui' },
    { chain: 'Toncoin', symbol: 'TON', address: 'UQCWDwqtvC_jml2hSf8laNQu4chYVCbHBpkbKbyDdxzM7Ma0', network: 'TON' },
    { chain: 'Dogecoin', symbol: 'DOGE', address: 'DMAkWQKx1H6ESG3beDBssn5mAAZcwkrYVh', network: 'Dogecoin' },
  ];

  getCommandName(): string {
    return 'donate';
  }

  getDescription(): string {
    return 'Display donation information to support the project';
  }

  protected async validate(_options: ParsedCliOptions): Promise<CliValidationResult> {
    // Donate command doesn't require specific validation
    return {
      isValid: true,
      options: _options,
    };
  }

  protected async executeCommand(): Promise<Partial<CommandResult>> {
    try {
      const message = this.formatDonationMessage();

      return {
        success: true,
        message,
        data: {
          addresses: this.donationAddresses,
          project: {
            name: 'cryptowallet-cli',
            description: 'Open-source cryptocurrency wallet generator',
            repository: 'https://github.com/yerofey/cryptowallet-cli',
            license: 'MIT',
          },
        },
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to display donation information: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Format donation message
   */
  private formatDonationMessage(): string {
    const cryptoAddresses = this.donationAddresses
      .map(({ symbol, address }) => `- ${symbol}: ${address}`)
      .join('\n    ');
    return `
    ──────────────────────────────────────────────────────
    Thank you for installing CW!

    If you'd like to support this project, consider making
    a donation. Your support is greatly appreciated!

    Donate Crypto:
    ${cryptoAddresses}

    Donate via Ko-fi:
    - https://ko-fi.com/yerofey

    Donate via PayPal:
    - https://paypal.me/Jerofej

    Thank you for your support!
    ──────────────────────────────────────────────────────
    `;
  }

  /**
   * Get donation address for specific chain
   */
  getDonationAddress(chainSymbol: string): DonationAddress | undefined {
    return this.donationAddresses.find(
      addr => addr.symbol.toUpperCase() === chainSymbol.toUpperCase()
    );
  }

  /**
   * Get all donation addresses
   */
  getAllDonationAddresses(): DonationAddress[] {
    return [...this.donationAddresses];
  }

  /**
   * Check if donation address exists for chain
   */
  hasDonationAddress(chainSymbol: string): boolean {
    return this.donationAddresses.some(
      addr => addr.symbol.toUpperCase() === chainSymbol.toUpperCase()
    );
  }

  /**
   * Get usage examples for this command
   */
  getUsageExamples(): string[] {
    return [
      'cw --donate                  # Show donation information',
    ];
  }

  /**
   * Get supported options for this command
   */
  getSupportedOptions(): string[] {
    return [
      '--donate                     Display donation information',
    ];
  }

  /**
   * Format donation address for copying
   */
  formatAddressForCopy(chainSymbol: string): string | null {
    const addr = this.getDonationAddress(chainSymbol);
    if (!addr) {
      return null;
    }

    return `${addr.chain} (${addr.symbol}): ${addr.address}`;
  }

  /**
   * Get donation statistics (if tracking is implemented)
   */
  getDonationStats(): {
    totalAddresses: number;
    supportedChains: string[];
    lastUpdated: string;
  } {
    return {
      totalAddresses: this.donationAddresses.length,
      supportedChains: this.donationAddresses.map(addr => addr.symbol),
      lastUpdated: '2024-01-01', // This would be updated when addresses change
    };
  }
}