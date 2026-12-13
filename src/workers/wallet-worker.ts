/**
 * Worker thread entry point for wallet generation
 */

import { parentPort, workerData } from 'node:worker_threads';
import { clearInterval, setInterval } from 'node:timers';
import type { WalletResult } from '../types/wallet.js';
import { WalletGenerationService } from '../core/wallet/WalletGenerationService.js';
import { ChainConfigService } from '../core/chain/ChainConfigService.js';
import { createDefaultWalletGeneratorFactory } from '../core/wallet/WalletGeneratorFactory.js';
import { 
  WorkerMessage, 
  WorkerConfig, 
  WorkerGenerateMessage, 
  WorkerResultMessage, 
  WorkerErrorMessage,
  WorkerProgressMessage,
  WorkerInitMessage,
  WorkerTerminateMessage
} from '../types/workers.js';
// WalletGenerationOptions is used in WorkerGenerateMessage type

/**
 * Worker thread class for handling wallet generation
 */
class WalletWorker {
  private config: WorkerConfig;
  private walletService: WalletGenerationService | null = null;
  private progressInterval: ReturnType<typeof setInterval> | null = null;

  constructor(config: WorkerConfig) {
    this.config = config;
    
    if (config.debug) console.log(`Wallet worker ${config.id} started`);
  }

  /**
   * Initialize the worker
   */
  async initialize(): Promise<void> {
    try {
      // Initialize services with correct chains directory
      const chainConfigService = new ChainConfigService(this.config.chainsDir);
      const generatorFactory = await createDefaultWalletGeneratorFactory();
      this.walletService = new WalletGenerationService(chainConfigService, generatorFactory);
      
      this.sendMessage({
        type: 'init',
        id: 'init',
        workerId: this.config.id,
        timestamp: Date.now(),
        config: this.config,
      });
    } catch (error) {
      this.sendError('init', 'Failed to initialize worker', error);
    }
  }

  /**
   * Handle incoming messages from the main thread
   */
  async handleMessage(message: WorkerMessage): Promise<void> {
    try {
      switch (message.type) {
        case 'init':
          await this.handleInit(message as WorkerInitMessage);
          break;
        case 'generate':
          await this.handleGenerate(message as WorkerGenerateMessage);
          break;
        case 'terminate':
          await this.handleTerminate(message as WorkerTerminateMessage);
          break;
        default:
          this.sendError(message.id, `Unknown message type: ${message.type}`);
      }
    } catch (error) {
      this.sendError(message.id, 'Failed to handle message', error);
    }
  }

  /**
   * Handle initialization message
   */
  private async handleInit(message: WorkerInitMessage): Promise<void> {
    this.config = { ...this.config, ...message.config };
    await this.initialize();
  }

  /**
   * Handle wallet generation request
   */
  private async handleGenerate(message: WorkerGenerateMessage): Promise<void> {
    if (!this.walletService) {
      this.sendError(message.id, 'Worker not initialized');
      return;
    }

    const startTime = Date.now();
    let attempts = 0;

    try {
      // Start progress reporting if configured
      if (this.config.progressInterval && this.config.progressInterval > 0) {
        this.startProgressReporting(message.id, startTime, () => attempts);
      }

      // Check if this is a constraint-based generation (vanity address)
      if (message.options.prefix || message.options.suffix) {
        const completed = message.sharedBuffer ? new Int32Array(message.sharedBuffer) : undefined;
        const result = await this.walletService.generateWithConstraints({
          ...message.options,
          onProgress: (attemptCount: number) => {
            attempts = attemptCount;
            const elapsed = Date.now() - startTime;
            this.sendProgress(message.id, attempts, elapsed ? (attempts * 1000) / elapsed : 0, elapsed);
          },
        }, () => completed !== undefined && Atomics.load(completed, 0) !== 0);

        attempts = result.attempts;
        
        const wallet = result.wallet ?? { addresses: [], error: 'No wallet generated' };
        this.sendResult(message.id, {
          ...wallet,
          found: result.found,
          prefixMatches: result.prefixMatches,
          suffixMatches: result.suffixMatches,
        }, attempts, Date.now() - startTime);
      } else {
        // Standard generation
        const result = await this.walletService.generateWallet(message.options);
        attempts = 1;
        
        this.sendResult(message.id, result, attempts, Date.now() - startTime);
      }
    } catch (error) {
      this.sendError(message.id, 'Wallet generation failed', error);
    } finally {
      this.stopProgressReporting();
    }
  }

  /**
   * Handle termination request
   */
  private async handleTerminate(message: WorkerTerminateMessage): Promise<void> {
    this.stopProgressReporting();
    
    // Send acknowledgment
    this.sendMessage({
      type: 'terminate',
      id: message.id,
      workerId: this.config.id,
      timestamp: Date.now(),
      reason: 'Worker terminated successfully',
    });

    // Exit the worker thread
    process.exit(0);
  }

  /**
   * Start progress reporting
   */
  private startProgressReporting(taskId: string, startTime: number, getAttempts: () => number): void {
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
    }

    this.progressInterval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const attempts = getAttempts();
      const rate = elapsed > 0 ? (attempts * 1000) / elapsed : 0;

      this.sendProgress(taskId, attempts, rate, elapsed);
    }, this.config.progressInterval ?? 1000);
  }

  /**
   * Stop progress reporting
   */
  private stopProgressReporting(): void {
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
      this.progressInterval = null;
    }
  }

  /**
   * Send a result message to the main thread
   */
  private sendResult(id: string, result: WalletResult, attempts: number, duration: number): void {
    const message: WorkerResultMessage = {
      type: 'result',
      id,
      workerId: this.config.id,
      timestamp: Date.now(),
      result,
      attempts,
      duration,
    };
    this.sendMessage(message);
  }

  /**
   * Send an error message to the main thread
   */
  private sendError(id: string, message: string, error?: unknown): void {
    const errorMessage: WorkerErrorMessage = {
      type: 'error',
      id,
      workerId: this.config.id,
      timestamp: Date.now(),
      error: message,
      ...(error instanceof Error && { context: { name: error.name } }),
    };
    this.sendMessage(errorMessage);
  }

  /**
   * Send a progress message to the main thread
   */
  private sendProgress(id: string, attempts: number, rate: number, elapsed: number): void {
    const message: WorkerProgressMessage = {
      type: 'progress',
      id,
      workerId: this.config.id,
      timestamp: Date.now(),
      attempts,
      rate,
      elapsed,
    };
    this.sendMessage(message);
  }

  /**
   * Send a message to the main thread
   */
  private sendMessage(message: WorkerMessage): void {
    if (parentPort) {
      parentPort.postMessage(message);
    } else if (this.config.debug) {
      console.error('No parent port available for worker communication');
    }
  }
}

// Initialize worker if running in worker thread
if (parentPort && workerData) {
  const worker = new WalletWorker(workerData as WorkerConfig);
  
  // Handle messages from main thread
  parentPort.on('message', async (message: WorkerMessage) => {
    await worker.handleMessage(message);
  });

  // Initialize the worker
  worker.initialize().catch((error) => {
    console.error('Failed to initialize worker:', error);
    process.exit(1);
  });
}

export { WalletWorker };
