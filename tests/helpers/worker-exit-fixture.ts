import { parentPort } from 'node:worker_threads';
import type { WorkerMessage } from '../../src/types/workers.js';

parentPort?.on('message', (message: WorkerMessage) => {
  if (message.type === 'generate' && message.options.chainId === 'EXIT_FIXTURE') {
    process.exit(17);
  }
});

// Register the exit probe first so every other message reaches the normal worker.
await import('../../src/workers/wallet-worker.js');
