import { describe, expect, it, spyOn } from 'bun:test';
import chalk from 'chalk';
import { OutputServiceImpl } from '../../../src/core/services/OutputService.js';
import type { ResolvedChainConfig } from '../../../src/types/chain.js';
import type { WalletResult } from '../../../src/types/wallet.js';
import { GOLDEN_MNEMONIC_12 } from '../../fixtures/golden-mnemonic.js';

const bitcoin: ResolvedChainConfig = {
  title: 'Bitcoin',
  startsWith: 'bc1q',
  prefixTest: '[0-9a-z]',
  flags: ['m', 'n', 'p', 's', 'f', 'g'],
  apps: ['trustwallet', 'ledger'],
  path: "m/84'/0",
  formats: {
    bech32: { format: 'bech32', startsWith: 'bc1q' },
    legacy: { format: 'legacy', startsWith: '1' },
  },
};

// Public BIP39 test phrase, public address fixtures, and dummy keys for display-only tests.
const wallet: WalletResult = {
  format: 'bech32',
  mnemonic: GOLDEN_MNEMONIC_12,
  privateExtendedKey: 'test-account-private-key',
  addresses: [
    {
      index: 0,
      address: 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu',
      privateKey: 'test-private-key-0',
      xpubKey: 'test-account-private-key',
    },
    { index: 1, address: 'bc1qnjg0jd8228aq7egyzacy8cys3knf9xvrerkf9g', privateKey: 'test-private-key-1' },
  ],
};

function captureOutput(render: () => void, colorLevel: 0 | 1 = 0): string {
  const lines: string[] = [];
  const log = spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    lines.push(args.map(String).join(' '));
  });
  const previousLevel = chalk.level;
  chalk.level = colorLevel;
  try {
    render();
    return lines.join('\n').replace(/ +$/gm, spaces => '␠'.repeat(spaces.length));
  } finally {
    chalk.level = previousLevel;
    log.mockRestore();
  }
}

describe('Production wallet output snapshots', () => {
  const output = new OutputServiceImpl();

  it('shows thread information and geek account details in legacy order', () => {
    const text = captureOutput(() => {
      output.displayThreadInfo(4, 8);
      output.displayCompleteWalletInfo(wallet, bitcoin, {
        chainId: 'BTC',
        geek: true,
        numberOfAddresses: 2,
      });
    });
    expect(text).toMatchSnapshot();
  });

  it('pads the real terminal QR pattern before the wallet details', () => {
    const text = captureOutput(() => {
      output.displayCompleteWalletInfo({ ...wallet, addresses: wallet.addresses.slice(0, 1) }, bitcoin, {
        chainId: 'BTC',
        showQR: true,
      });
    });
    expect(text).toMatchSnapshot();
    expect(text).not.toContain('test-account-private-key');
  });

  it('highlights matches on separate addresses with the legacy magenta color', () => {
    const [first, second] = wallet.addresses;
    if (!first || !second) throw new Error('Expected two fixture addresses');

    const text = captureOutput(() => output.displayCompleteWalletInfo({
      ...wallet,
      prefixMatches: [first.address],
      suffixMatches: [second.address],
    }, bitcoin, { chainId: 'BTC', prefix: 'cr8', suffix: 'f9g', numberOfAddresses: 2 }), 1);
    expect(text).toMatchSnapshot();
  });

  it('keeps auxiliary addresses visible without an index or an empty key', () => {
    const config = {
      ...bitcoin,
      title: 'The Open Network',
      network: 'TON',
      startsWith: 'EQ|UQ',
      requiresActivation: true,
      apps: ['tonkeeper', 'tonhub', 'trustwallet'],
    };
    const result = {
      format: 'W5',
      mnemonic: GOLDEN_MNEMONIC_12,
      addresses: [
        { index: 0, address: 'UQ-fixture-address', title: 'Non-bounceable' },
        { index: 1, address: 'EQ-fixture-address', title: 'Bounceable', breakLine: true, show: true },
      ],
    };
    const text = captureOutput(() => output.displayCompleteWalletInfo(result, config, { chainId: 'TON' }));
    expect(text).toMatchSnapshot();
  });

  it('prints mnemonic and optional geek details before a CSV without printing addresses or copying', () => {
    const text = captureOutput(() => {
      const printedDetails = output.displayCompleteWalletInfo(wallet, bitcoin, {
        chainId: 'BTC',
        geek: true,
        displayAsText: false,
        copy: true,
      });
      expect(printedDetails).toBe(true);
    });
    expect(text).toBe(`🔐  test-account-private-key\n📄  ${GOLDEN_MNEMONIC_12}`);
  });

  it('sorts visible ticker labels and preserves the legacy list layout', () => {
    const text = captureOutput(() => output.displayChainList([
      { id: 'TRX', title: 'TRX' },
      { id: 'ETH', title: 'Ethereum' },
      { id: 'BTC', title: 'Bitcoin' },
      { id: 'EVM', title: 'EVM' },
      { id: 'EMPTY', title: '' },
    ]));
    expect(text).toMatchSnapshot();
  });
});
