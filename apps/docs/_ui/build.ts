const entrypoints = ['@webtui/css/utils/box.css', '@webtui/css/components/badge.css'];
const stylesheets = await Promise.all(
  entrypoints.map((entrypoint) => Bun.file(new URL(import.meta.resolve(entrypoint))).text()),
);

await Bun.write(new URL('../assets/css/webtui.css', import.meta.url), [
  '/* WebTUI is MIT licensed. See ../licenses/webtui.txt. */',
  '@layer utils, components;',
  ...stylesheets,
].join('\n'));
