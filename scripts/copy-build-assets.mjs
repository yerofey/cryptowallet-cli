import { chmod, cp, rm } from 'node:fs/promises';

const source = new URL('../src/chains/', import.meta.url);
const target = new URL('../dist/chains/', import.meta.url);

await rm(target, { recursive: true, force: true });
await cp(source, target, { recursive: true });

if (process.platform !== 'win32') {
  await chmod(new URL('../dist/cli/index.js', import.meta.url), 0o755);
}
