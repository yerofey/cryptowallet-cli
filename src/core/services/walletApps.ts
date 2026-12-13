/**
 * Wallet app display names (parity with master Method.js)
 */
export const WALLET_APP_LABELS: Record<string, string> = {
  backpack: 'Backpack',
  bitget: 'Bitget Wallet',
  coinbase: 'Coinbase Wallet',
  daedalus: 'Daedalus',
  eternl: 'Eternl',
  jupiter: 'Jupiter',
  keplr: 'Keplr',
  ledger: 'Ledger',
  lobstr: 'Lobstr',
  magiceden: 'Magic Eden',
  metamask: 'MetaMask',
  mytonwallet: 'MyTonWallet',
  nami: 'Nami Wallet',
  okx: 'OKX Wallet',
  osmwallet: 'OsmWallet',
  phantom: 'Phantom',
  plug: 'Plug',
  rabet: 'Rabet',
  rainbow: 'Rainbow',
  solar: 'Solar',
  stellarx: 'StellarX',
  suiet: 'Suiet',
  suiwallet: 'Sui Wallet',
  tonhub: 'Tonhub',
  tonkeeper: 'Tonkeeper',
  tronlink: 'TronLink',
  trustwallet: 'Trust Wallet',
  uniswap: 'Uniswap',
  vespr: 'VESPR',
  xumm: 'Xumm',
  yoroi: 'Yoroi',
  'harmony-chrome-ext': 'Harmony Chrome Extension Wallet',
  'binance-chain-wallet': 'Binance Chain Wallet',
  electrum: 'Electrum',
  exodus: 'Exodus',
};

export function formatWalletAppsList(appKeys: string[]): string {
  const names = Object.entries(WALLET_APP_LABELS)
    .filter(([key]) => appKeys.includes(key))
    .map(([, label]) => label);
  let appsString = names.join(', ');
  if (appKeys.length > 0) {
    appsString += ' and any other wallet app (either using mnemonic or private key)';
  }
  return appsString;
}
