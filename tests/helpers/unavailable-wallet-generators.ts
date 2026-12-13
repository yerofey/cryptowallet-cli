Bun.plugin({
  name: 'Unavailable wallet generator fixture',
  setup(build) {
    build.onResolve({ filter: /(?:Litecoin|Dogecoin)WalletGenerator\.js$/ }, () => {
      throw new Error('Test wallet generator load failure');
    });
  },
});
