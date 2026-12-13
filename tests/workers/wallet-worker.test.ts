import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import type { WorkerConfig, WorkerGenerateMessage, WorkerMessage } from '../../src/types/workers.js';
import { GOLDEN_MNEMONIC_12 } from '../fixtures/golden-mnemonic.js';

const workerConfig: WorkerConfig = {
  id: 1,
  chainsDir: fileURLToPath(new URL('../../src/chains', import.meta.url)),
  debug: false,
  progressInterval: 0,
};

async function nextMessage(worker: Worker): Promise<WorkerMessage> {
  const [message] = await once(worker, 'message');
  return message as WorkerMessage;
}

describe('WalletWorker protocol', () => {
  let worker: Worker;

  beforeEach(async () => {
    const script = new URL('../../src/workers/wallet-worker.ts', import.meta.url);
    worker = new Worker(script, { workerData: workerConfig });
    expect(await nextMessage(worker)).toMatchObject({ type: 'init', workerId: 1 });
  });

  afterEach(async () => {
    await worker.terminate();
  });

  test('correlates a generated wallet with the request id', async () => {
    const reply = nextMessage(worker);
    const request: WorkerGenerateMessage = {
      type: 'generate',
      id: 'generate-fixture',
      workerId: 1,
      timestamp: Date.now(),
      options: { chainId: 'EVM', mnemonic: GOLDEN_MNEMONIC_12 },
    };
    worker.postMessage(request);

    const response = await reply;
    if (response.type !== 'result') throw new Error(`Unexpected message type: ${response.type}`);
    expect(response.id).toBe(request.id);
    expect(response.workerId).toBe(1);
    expect(response.attempts).toBe(1);
    expect(response.result.addresses[0]?.address).toBe('0x9858EfFD232B4033E47d90003D41EC34EcaEda94');
  });

  test('sends a correlated error for an unsupported message', async () => {
    const reply = nextMessage(worker);
    worker.postMessage({ type: 'unknown', id: 'unknown-request' });
    expect(await reply).toMatchObject({
      type: 'error',
      id: 'unknown-request',
      workerId: 1,
      error: 'Unknown message type: unknown',
    });
  });

  test('acknowledges termination before exiting', async () => {
    const reply = nextMessage(worker);
    const exit = once(worker, 'exit');
    worker.postMessage({ type: 'terminate', id: 'terminate-worker' });
    expect(await reply).toMatchObject({ type: 'terminate', id: 'terminate-worker', workerId: 1 });
    expect(await exit).toEqual([0]);
  });
});
