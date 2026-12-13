/**
 * CLI Commands Export
 * Centralized export for all CLI command classes
 */

export { BaseCommand } from './BaseCommand.js';
export { GenerateWalletCommand } from './GenerateWalletCommand.js';
export { ListChainsCommand } from './ListChainsCommand.js';
export { VersionCommand } from './VersionCommand.js';
export { DonateCommand } from './DonateCommand.js';
export { MnemonicCommand } from './MnemonicCommand.js';

/**
 * Command registry for dynamic command loading
 */
export const COMMAND_REGISTRY = {
  generate: 'GenerateWalletCommand',
  list: 'ListChainsCommand',
  version: 'VersionCommand',
  donate: 'DonateCommand',
  mnemonic: 'MnemonicCommand',
} as const;

/**
 * Available command types
 */
export type CommandType = keyof typeof COMMAND_REGISTRY;

/**
 * Command metadata for help generation
 */
export interface CommandMetadata {
  name: string;
  description: string;
  aliases: string[];
  examples: string[];
  options: string[];
}

/**
 * Get metadata for all commands
 */
export function getAllCommandMetadata(): Record<CommandType, CommandMetadata> {
  return {
    generate: {
      name: 'generate',
      description: 'Generate cryptocurrency wallet addresses',
      aliases: ['gen', 'wallet'],
      examples: [
        'cw -c BTC                    # Generate Bitcoin wallet',
        'cw -c ETH -n 5               # Generate 5 Ethereum addresses',
        'cw -c BTC -f bech32          # Generate Bitcoin with bech32 format',
        'cw -c ETH -p abc             # Generate Ethereum address with prefix "abc"',
        'cw -c BTC -m "your mnemonic" # Generate from existing mnemonic',
      ],
      options: [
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
      ],
    },
    list: {
      name: 'list',
      description: 'List all supported blockchain networks',
      aliases: ['ls', 'chains'],
      examples: [
        'cw -l                        # List all supported chains',
        'cw --list                    # List all supported chains',
        'cw -l --geek                 # List chains with detailed information',
      ],
      options: [
        '-l, --list                   List all supported blockchain networks',
        '--geek                       Show detailed technical information',
      ],
    },
    version: {
      name: 'version',
      description: 'Display version information',
      aliases: ['ver', 'v'],
      examples: [
        'cw -v                        # Show version',
        'cw --version                 # Show version',
        'cw -v --geek                 # Show detailed version information',
      ],
      options: [
        '-v, --version                Display version information',
        '--geek                       Show detailed system information',
      ],
    },
    donate: {
      name: 'donate',
      description: 'Display donation information to support the project',
      aliases: ['support', 'tip'],
      examples: [
        'cw --donate                  # Show donation information',
        'cw --donate --geek           # Show detailed donation information',
      ],
      options: [
        '--donate                     Display donation information',
        '--geek                       Show detailed project information',
      ],
    },
    mnemonic: {
      name: 'mnemonic',
      description: 'Generate or validate mnemonic phrases',
      aliases: ['seed', 'phrase'],
      examples: [
        'cw -m                        # Generate 12-word mnemonic',
        'cw -m -n 24                  # Generate 24-word mnemonic',
        'cw -m "word1 word2..."       # Validate existing mnemonic',
        'cw -m "word1 word2..." -c BTC # Validate mnemonic for Bitcoin',
        'cw -m --geek                 # Generate with technical details',
      ],
      options: [
        '-m, --mnemonic [phrase]      Generate new mnemonic or validate existing',
        '-n, --number <words>         Number of words (12, 15, 18, 21, 24)',
        '-c, --chain <chain>          Validate mnemonic for specific chain',
        '--geek                       Show technical details and entropy information',
      ],
    },
  };
}

/**
 * Get command metadata by name
 */
export function getCommandMetadata(command: CommandType): CommandMetadata | undefined {
  return getAllCommandMetadata()[command];
}

/**
 * Check if a command exists
 */
export function isValidCommand(command: string): command is CommandType {
  return command in COMMAND_REGISTRY;
}

/**
 * Get command name from alias
 */
export function resolveCommandAlias(alias: string): CommandType | undefined {
  const metadata = getAllCommandMetadata();
  
  for (const [command, meta] of Object.entries(metadata)) {
    if (meta.name === alias || meta.aliases.includes(alias)) {
      return command as CommandType;
    }
  }
  
  return undefined;
}