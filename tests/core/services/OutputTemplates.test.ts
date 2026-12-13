/**
 * Unit tests for OutputTemplates class
 */

import { OutputTemplates } from '../../../src/core/services/OutputTemplates.js';
import { ChainConfig } from '../../../src/types/chain.js';

describe('OutputTemplates', () => {
  const mockBitcoinConfig: ChainConfig = {
    title: 'Bitcoin',
    startsWith: 'bc1q',
    prefixTest: '[0-9a-z]',
    flags: ['m', 'n', 'p', 's', 'f', 'g'],
    apps: ['trustwallet', 'electrum'],
    formats: {
      bech32: {
        format: 'bech32',
        startsWith: 'bc1q',
        path: "m/84'/0",
        purpose: 84
      },
      legacy: {
        format: 'legacy',
        startsWith: '1',
        path: "m/44'/0",
        purpose: 44
      },
      segwit: {
        format: 'segwit',
        startsWith: '3',
        path: "m/49'/0",
        purpose: 49
      }
    }
  };

  const mockEthereumConfig: ChainConfig = {
    title: 'Ethereum',
    network: 'EVM',
    startsWith: '0x',
    prefixTest: '[0-9a-fA-F]',
    flags: ['m', 'p', 's'],
    apps: ['metamask', 'trustwallet', 'phantom']
  };

  const mockSolanaConfig: ChainConfig = {
    title: 'Solana',
    network: 'SVM',
    startsWith: '',
    prefixTest: '[1-9A-HJ-NP-Za-km-z]',
    flags: ['m'],
    apps: ['phantom', 'solflare']
  };

  describe('getWalletHeader', () => {
    it('should format wallet header with colors and emojis by default', () => {
      const result = OutputTemplates.getWalletHeader('Bitcoin');
      expect(result).toContain('✨');
      expect(result).toContain('Done! Here is your brand new Bitcoin wallet:');
    });

    it('should include format in header when provided', () => {
      const result = OutputTemplates.getWalletHeader('Bitcoin', 'bech32');
      expect(result).toContain('Bitcoin (bech32)');
    });

    it('should format without colors when useColors is false', () => {
      const result = OutputTemplates.getWalletHeader('Bitcoin', undefined, { useColors: false });
      expect(result).not.toMatch(/\u001b\[[0-9;]*m/); // No ANSI color codes
      expect(result).toContain('✨');
    });

    it('should format without emojis when useEmojis is false', () => {
      const result = OutputTemplates.getWalletHeader('Bitcoin', undefined, { useEmojis: false });
      expect(result).not.toContain('✨');
      expect(result).toContain('Done! Here is your brand new Bitcoin wallet:');
    });
  });

  describe('getMnemonicDisplay', () => {
    const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';

    it('should format mnemonic with emoji and colors by default', () => {
      const result = OutputTemplates.getMnemonicDisplay(testMnemonic);
      expect(result).toContain('📄');
      expect(result).toContain(testMnemonic);
    });

    it('should format without colors when useColors is false', () => {
      const result = OutputTemplates.getMnemonicDisplay(testMnemonic, { useColors: false });
      expect(result).not.toMatch(/\u001b\[[0-9;]*m/);
      expect(result).toContain('📄');
    });

    it('should use text label when useEmojis is false', () => {
      const result = OutputTemplates.getMnemonicDisplay(testMnemonic, { useEmojis: false });
      expect(result).not.toContain('📄');
      expect(result).toContain('Mnemonic:');
    });
  });

  describe('getAddressDisplay', () => {
    const testAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';

    it('should format address with emoji and colors by default', () => {
      const result = OutputTemplates.getAddressDisplay(testAddress);
      expect(result).toContain('👛');
      expect(result).toContain(testAddress);
    });

    it('should include index when provided', () => {
      const result = OutputTemplates.getAddressDisplay(testAddress, 0);
      expect(result).toContain('Address 1:');
    });

    it('should format without colors when useColors is false', () => {
      const result = OutputTemplates.getAddressDisplay(testAddress, undefined, { useColors: false });
      expect(result).not.toMatch(/\u001b\[[0-9;]*m/);
      expect(result).toContain('👛');
    });

    it('should use text label when useEmojis is false', () => {
      const result = OutputTemplates.getAddressDisplay(testAddress, undefined, { useEmojis: false });
      expect(result).not.toContain('👛');
      expect(result).toContain('Address:');
    });
  });

  describe('getPrivateKeyDisplay', () => {
    const testPrivateKey = 'KwDiBf89QgGbjEhKnhXJuH7LrciVrZi3qYjgd9M7rFU73sVHnoWn';

    it('should format private key with emoji and colors by default', () => {
      const result = OutputTemplates.getPrivateKeyDisplay(testPrivateKey);
      expect(result).toContain('🔑');
      expect(result).toContain(testPrivateKey);
    });

    it('should format without colors when useColors is false', () => {
      const result = OutputTemplates.getPrivateKeyDisplay(testPrivateKey, { useColors: false });
      expect(result).not.toMatch(/\u001b\[[0-9;]*m/);
      expect(result).toContain('🔑');
    });

    it('should use text label when useEmojis is false', () => {
      const result = OutputTemplates.getPrivateKeyDisplay(testPrivateKey, { useEmojis: false });
      expect(result).not.toContain('🔑');
      expect(result).toContain('Private Key:');
    });
  });

  describe('getThreadInfo', () => {
    it('should format thread info with suggestion when not using all threads', () => {
      const result = OutputTemplates.getThreadInfo(2, 8);
      expect(result).toContain('⚡');
      expect(result).toContain('Using 2/8 threads');
      expect(result).toContain('pass "-t 7"');
    });

    it('should format thread info without suggestion when using optimal threads', () => {
      const result = OutputTemplates.getThreadInfo(7, 8);
      expect(result).toContain('Using 7/8 threads');
      expect(result).not.toContain('pass "-t');
    });

    it('should format without colors when useColors is false', () => {
      const result = OutputTemplates.getThreadInfo(2, 8, { useColors: false });
      expect(result).not.toMatch(/\u001b\[[0-9;]*m/);
      expect(result).toContain('⚡');
    });

    it('should format without emojis when useEmojis is false', () => {
      const result = OutputTemplates.getThreadInfo(2, 8, { useEmojis: false });
      expect(result).not.toContain('⚡');
      expect(result).toContain('Using 2/8 threads');
    });
  });

  describe('getChainInfo', () => {
    it('should format EVM chain info correctly', () => {
      const result = OutputTemplates.getChainInfo(mockEthereumConfig);
      expect(result).toContain('🆒');
      expect(result).toContain('Ethereum, Base or any other L1/L2/L3 chain (EVM compatible)');
    });

    it('should format Bitcoin-like chain info with multiple formats', () => {
      const result = OutputTemplates.getChainInfo(mockBitcoinConfig);
      expect(result).toContain('🆒');
      expect(result).toContain('different wallet formats: bech32, legacy, segwit');
      expect(result).toContain('-f flag');
    });

    it('should format generic chain info for other networks', () => {
      const result = OutputTemplates.getChainInfo(mockSolanaConfig);
      expect(result).toContain('🆒');
      expect(result).toContain('You can use this wallet for Solana network');
    });

    it('should format without colors when useColors is false', () => {
      const result = OutputTemplates.getChainInfo(mockEthereumConfig, undefined, { useColors: false });
      expect(result).not.toMatch(/\u001b\[[0-9;]*m/);
      expect(result).toContain('🆒');
    });

    it('should format without emojis when useEmojis is false', () => {
      const result = OutputTemplates.getChainInfo(mockEthereumConfig, undefined, { useEmojis: false });
      expect(result).not.toContain('🆒');
      expect(result).toContain('You can use this wallet for Ethereum');
    });
  });

  describe('getUsageInstructions', () => {
    it('should format usage instructions with app list', () => {
      const result = OutputTemplates.getUsageInstructions(mockEthereumConfig);
      expect(result).toContain('💾');
      expect(result).toContain('MetaMask, Trust Wallet, Phantom');
      expect(result).toContain('either using mnemonic or private key');
    });

    it('should format usage instructions without app list when apps not provided', () => {
      const configWithoutApps: ChainConfig = {
        ...mockEthereumConfig,
        apps: undefined
      };
      const result = OutputTemplates.getUsageInstructions(configWithoutApps);
      expect(result).toContain('any compatible wallet app');
    });

    it('should capitalize app names correctly', () => {
      const result = OutputTemplates.getUsageInstructions(mockEthereumConfig);
      expect(result).toContain('MetaMask');
      expect(result).toContain('Trust Wallet');
      expect(result).toContain('Phantom');
    });

    it('should format without colors when useColors is false', () => {
      const result = OutputTemplates.getUsageInstructions(mockEthereumConfig, { useColors: false });
      expect(result).not.toMatch(/\u001b\[[0-9;]*m/);
      expect(result).toContain('💾');
    });

    it('should format without emojis when useEmojis is false', () => {
      const result = OutputTemplates.getUsageInstructions(mockEthereumConfig, { useEmojis: false });
      expect(result).not.toContain('💾');
      expect(result).toContain('You can import this wallet');
    });
  });

  describe('getDonationInfo', () => {
    it('should format donation info with emoji and colors by default', () => {
      const result = OutputTemplates.getDonationInfo();
      expect(result).toContain('🙏');
      expect(result).toContain('Consider supporting this project');
      expect(result).toContain('cw --donate');
    });

    it('should format without colors when useColors is false', () => {
      const result = OutputTemplates.getDonationInfo({ useColors: false });
      expect(result).not.toMatch(/\u001b\[[0-9;]*m/);
      expect(result).toContain('🙏');
    });

    it('should format without emojis when useEmojis is false', () => {
      const result = OutputTemplates.getDonationInfo({ useEmojis: false });
      expect(result).not.toContain('🙏');
      expect(result).toContain('Consider supporting this project');
    });
  });

  describe('getErrorMessage', () => {
    it('should format error message with emoji and colors by default', () => {
      const result = OutputTemplates.getErrorMessage('Test error');
      expect(result).toContain('❌');
      expect(result).toContain('Test error');
    });

    it('should format without colors when useColors is false', () => {
      const result = OutputTemplates.getErrorMessage('Test error', { useColors: false });
      expect(result).not.toMatch(/\u001b\[[0-9;]*m/);
      expect(result).toContain('❌');
    });

    it('should format without emojis when useEmojis is false', () => {
      const result = OutputTemplates.getErrorMessage('Test error', { useEmojis: false });
      expect(result).not.toContain('❌');
      expect(result).toContain('Error: Test error');
    });
  });

  describe('getWarningMessage', () => {
    it('should format warning message with emoji and colors by default', () => {
      const result = OutputTemplates.getWarningMessage('Test warning');
      expect(result).toContain('⚠️');
      expect(result).toContain('Test warning');
    });

    it('should format without colors when useColors is false', () => {
      const result = OutputTemplates.getWarningMessage('Test warning', { useColors: false });
      expect(result).not.toMatch(/\u001b\[[0-9;]*m/);
      expect(result).toContain('⚠️');
    });

    it('should format without emojis when useEmojis is false', () => {
      const result = OutputTemplates.getWarningMessage('Test warning', { useEmojis: false });
      expect(result).not.toContain('⚠️');
      expect(result).toContain('Warning: Test warning');
    });
  });

  describe('getBetaWarning', () => {
    it('should format beta warning correctly', () => {
      const result = OutputTemplates.getBetaWarning();
      expect(result).toContain('⚠️');
      expect(result).toContain('This chain is in BETA - use with caution');
    });

    it('should format without colors when useColors is false', () => {
      const result = OutputTemplates.getBetaWarning({ useColors: false });
      expect(result).not.toMatch(/\u001b\[[0-9;]*m/);
      expect(result).toContain('⚠️');
    });

    it('should format without emojis when useEmojis is false', () => {
      const result = OutputTemplates.getBetaWarning({ useEmojis: false });
      expect(result).not.toContain('⚠️');
      expect(result).toContain('Warning: This chain is in BETA');
    });
  });

  describe('getUntestedWarning', () => {
    it('should format untested warning correctly', () => {
      const result = OutputTemplates.getUntestedWarning();
      expect(result).toContain('⚠️');
      expect(result).toContain('This chain implementation is not fully tested');
    });

    it('should format without colors when useColors is false', () => {
      const result = OutputTemplates.getUntestedWarning({ useColors: false });
      expect(result).not.toMatch(/\u001b\[[0-9;]*m/);
      expect(result).toContain('⚠️');
    });

    it('should format without emojis when useEmojis is false', () => {
      const result = OutputTemplates.getUntestedWarning({ useEmojis: false });
      expect(result).not.toContain('⚠️');
      expect(result).toContain('Warning: This chain implementation');
    });
  });

  describe('getQRCodeHeader', () => {
    it('should format QR code header with emoji and colors by default', () => {
      const result = OutputTemplates.getQRCodeHeader();
      expect(result).toContain('📱');
      expect(result).toContain('QR Code:');
    });

    it('should format without colors when useColors is false', () => {
      const result = OutputTemplates.getQRCodeHeader({ useColors: false });
      expect(result).not.toMatch(/\u001b\[[0-9;]*m/);
      expect(result).toContain('📱');
    });

    it('should format without emojis when useEmojis is false', () => {
      const result = OutputTemplates.getQRCodeHeader({ useEmojis: false });
      expect(result).not.toContain('📱');
      expect(result).toContain('QR Code:');
    });
  });

  describe('getFormatInfo', () => {
    it('should format format information correctly', () => {
      const result = OutputTemplates.getFormatInfo('bech32');
      expect(result).toContain('Format: bech32');
    });

    it('should format without colors when useColors is false', () => {
      const result = OutputTemplates.getFormatInfo('bech32', { useColors: false });
      expect(result).not.toMatch(/\u001b\[[0-9;]*m/);
      expect(result).toContain('Format: bech32');
    });
  });
});