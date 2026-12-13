declare module 'tronweb' {
  const TronWeb: {
    utils: {
      accounts: {
        generateAccountWithMnemonic(mnemonic: string): {
          address: string;
          privateKey: string;
          publicKey: string;
        };
      };
    };
  };

  export default TronWeb;
}
