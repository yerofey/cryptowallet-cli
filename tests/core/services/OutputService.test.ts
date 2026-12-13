import { stripVTControlCharacters } from 'node:util';
import { describe, expect, it, spyOn } from 'bun:test';
import { OutputServiceImpl } from '../../../src/core/services/OutputService.js';
import type { WalletAddress, WalletResult } from '../../../src/types/wallet.js';
import { GOLDEN_MNEMONIC_12 } from '../../fixtures/golden-mnemonic.js';

const address: WalletAddress = {
  index: 0,
  address: 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu',
  privateKey: 'example-private-key',
  publicKey: 'example-public-key',
  xpubKey: 'example-extended-public-key',
};
const alternate: WalletAddress = {
  index: 1,
  address: '3Gp6XYWHwEFdDrLkDwzhSjFEZ5hXH8t6zK',
  title: 'Alternate address',
};
const wallet: WalletResult = {
  format: 'bech32',
  mnemonic: GOLDEN_MNEMONIC_12,
  privateExtendedKey: 'example-account-private-key',
  addresses: [address],
};

function captureLines(display: () => void): string[] {
  const log = spyOn(console, 'log').mockImplementation(() => {});
  try {
    display();
    return log.mock.calls.map(args => stripVTControlCharacters(args.join(' ')));
  } finally {
    log.mockRestore();
  }
}

describe('OutputService', () => {
  const output = new OutputServiceImpl();

  describe('formatConsoleOutput', () => {
    it('renders a wallet with exact plain-text field order', () => {
      expect(output.formatConsoleOutput(wallet, { useColors: false })).toBe([
        'Format: bech32',
        '',
        'Mnemonic: ' + GOLDEN_MNEMONIC_12,
        '',
        'Address: ' + address.address,
        'Private Key: example-private-key',
      ].join('\n'));
    });

    it('includes account and public key details with geek output', () => {
      const text = output.formatConsoleOutput(wallet, { showGeek: true, useColors: false });
      expect(text).toContain('Extended Private Key: example-account-private-key');
      expect(text).toContain('Public Key: example-public-key');
      expect(text).toContain('Extended Public Key: example-extended-public-key');
    });

    it('omits a duplicate extended public key field', () => {
      const text = output.formatConsoleOutput({
        ...wallet,
        addresses: [{ ...address, xpubKey: wallet.privateExtendedKey }],
      }, { showGeek: true, useColors: false });
      expect(text).toContain('Extended Private Key: example-account-private-key');
      expect(text).not.toContain('Extended Public Key:');
    });

    it.each([
      { options: { showMnemonic: false }, hidden: GOLDEN_MNEMONIC_12, visible: 'example-private-key' },
      { options: { showPrivateKeys: false }, hidden: 'example-private-key', visible: GOLDEN_MNEMONIC_12 },
    ])('applies the requested secret visibility without hiding addresses', ({ options, hidden, visible }) => {
      const text = output.formatConsoleOutput(wallet, { ...options, useColors: false });
      expect(text).toContain(address.address);
      expect(text).toContain(visible);
      expect(text).not.toContain(hidden);
      expect(text).not.toContain('example-account-private-key');
    });

    it('shows beta and untested warnings ahead of wallet details', () => {
      const text = output.formatConsoleOutput({ ...wallet, beta: true, tested: false }, { useColors: false });
      expect(text.split('\n').slice(0, 5)).toEqual([
        'Format: bech32',
        '',
        '⚠️  This chain is in BETA - use with caution',
        '',
        '⚠️  This chain implementation is not fully tested',
      ]);
    });

    it('keeps titled auxiliary addresses visible and omits hidden addresses', () => {
      const text = output.formatConsoleOutput({
        ...wallet,
        addresses: [{ ...address, show: false }, alternate],
      }, { useColors: false });
      expect(text.split('\n')).toContain('Alternate address');
      expect(text.split('\n')).toContain('Address 2: ' + alternate.address);
      expect(text).not.toContain(address.address);
      expect(text).not.toContain('Private Key:');
    });
  });

  describe('formatAddressTable', () => {
    it('shows an indexed row and an empty private-key cell for an auxiliary address', () => {
      const [header, , first, second] = stripVTControlCharacters(
        output.formatAddressTable([address, alternate]),
      ).split('\n');
      expect(header).toBe('Index | Address | Private Key');
      expect(first).toBe('1 | ' + address.address + ' | example-private-key');
      expect(second).toBe('2 | ' + alternate.address + ' | ');
    });

    it('allows public keys without disclosing private keys', () => {
      const [header, , first] = stripVTControlCharacters(output.formatAddressTable([address], {
        showPrivateKeys: false,
        showPublicKeys: true,
      })).split('\n');
      expect(header).toBe('Index | Address | Public Key');
      expect(first).toBe('1 | ' + address.address + ' | example-public-key');
    });

    it('handles an empty address list', () => {
      expect(output.formatAddressTable([])).toBe('No addresses to display');
    });
  });

  describe('formatForClipboard', () => {
    it('formats multiple addresses without blank private-key fields', () => {
      expect(output.formatForClipboard({ ...wallet, addresses: [address, alternate] })).toBe([
        'Mnemonic: ' + GOLDEN_MNEMONIC_12,
        '',
        'Address 1:',
        'Address: ' + address.address,
        'Private Key: example-private-key',
        '',
        'Address 2:',
        'Address: ' + alternate.address,
      ].join('\n'));
    });

    it.each([
      { options: { includeMnemonic: false }, hidden: GOLDEN_MNEMONIC_12, visible: 'example-private-key' },
      { options: { includePrivateKeys: false }, hidden: 'example-private-key', visible: GOLDEN_MNEMONIC_12 },
    ])('applies the requested secret visibility to clipboard text', ({ options, hidden, visible }) => {
      const text = output.formatForClipboard(wallet, options);
      expect(text).toContain('Address: ' + address.address);
      expect(text).toContain(visible);
      expect(text).not.toContain(hidden);
    });
  });

  describe('console display', () => {
    it('prints indexed addresses and only the available key fields', () => {
      const lines = captureLines(() => output.displayWalletAddresses([address, alternate]));
      expect(lines).toEqual([
        '👛  Address 1:' + address.address,
        '🔑  example-private-key',
        '🔓  Public Key: example-public-key',
        '🔗  Extended Public Key: example-extended-public-key',
        '',
        'Alternate address',
        '👛  Address 2:' + alternate.address,
      ]);
    });

    it('omits a hidden address and its associated key fields', () => {
      expect(captureLines(() => output.displayWalletAddresses([{ ...address, show: false }]))).toEqual([]);
    });

    it('uses the legacy app labels and omits the hint when no apps are configured', () => {
      const chain = { title: 'Ethereum', startsWith: '0x', prefixTest: '', flags: ['m'] };
      expect(captureLines(() => output.displayUsageInstructions({
        ...chain,
        apps: ['trustwallet', 'metamask'],
      }))).toEqual([
        '💾  You can import this wallet into MetaMask, Trust Wallet and any other wallet app (either using mnemonic or private key)',
      ]);
      expect(captureLines(() => output.displayUsageInstructions(chain))).toEqual([]);
    });
  });

  describe('message formatting', () => {
    it('renders the operation messages and a fallback for empty errors', () => {
      expect(stripVTControlCharacters(output.formatSuccess('Saved'))).toBe('✅ Saved');
      expect(stripVTControlCharacters(output.formatWarning('Check the address'))).toBe('⚠️  Check the address');
      expect(stripVTControlCharacters(output.formatInfo('Finished'))).toBe('ℹ️  Finished');
      expect(stripVTControlCharacters(output.formatError(new Error('Write failed')))).toBe('❌ Error: Write failed');
      expect(stripVTControlCharacters(output.formatError(new Error()))).toBe('❌ Error: Unknown error occurred');
    });
  });
});
