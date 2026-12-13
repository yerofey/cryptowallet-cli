import { beforeEach, describe, expect, it } from 'bun:test';
import { DonateCommand } from '../../../src/cli/commands/DonateCommand.js';
import type { ParsedCliOptions } from '../../../src/types/cli.js';

const options: ParsedCliOptions = {
  chain: 'BTC',
  filename: 'test.csv',
  format: '',
  geek: false,
  mnemonic: '',
  number: 1,
  prefix: '',
  prefixIsCaseSensitive: false,
  suffix: '',
  suffixIsCaseSensitive: false,
};

describe('DonateCommand', () => {
  let command: DonateCommand;

  beforeEach(() => {
    command = new DonateCommand();
  });

  it('renders the approved legacy donation recipients and payment links', async () => {
    const result = await command.execute(options);
    expect(result.success).toBe(true);
    expect(result.exitCode).toBe(0);
    expect(result.message?.replace(/ +$/gm, spaces => '␠'.repeat(spaces.length))).toMatchSnapshot();
  });

  it('prints the same information with the geek option', async () => {
    const regular = await command.execute(options);
    const geek = await command.execute({ ...options, geek: true });
    expect(geek.message).toBe(regular.message);
  });

  it('provides the original recipient list in display order', () => {
    const symbols = ['USDT', 'BTC', 'ETH', 'SOL', 'SUI', 'TON', 'DOGE'];
    expect(command.getAllDonationAddresses().map(({ symbol }) => symbol)).toEqual(symbols);
    expect(command.getDonationStats().supportedChains).toEqual(symbols);
  });

  it('looks up and formats a matching recipient case-insensitively', () => {
    const btc = command.getDonationAddress('BTC');
    expect(btc).toBeDefined();
    expect(command.getDonationAddress('btc')).toEqual(btc);
    expect(command.hasDonationAddress('btc')).toBe(true);
    expect(command.formatAddressForCopy('btc')).toBe(`Bitcoin (BTC): ${btc?.address}`);
    expect(command.getDonationAddress('UNKNOWN')).toBeUndefined();
    expect(command.formatAddressForCopy('UNKNOWN')).toBeNull();
  });
});
