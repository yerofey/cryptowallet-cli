/**
 * Manager for wallet generation worker threads
 */

import { Worker } from 'node:worker_threads';
import { EventEmitter } from 'node:events';
import { URL, fileURLToPath } from 'node:url';
import { setTimeout, setInterval, clearTimeout, clearInterval } from 'node:timers';
import {
  WorkerMessage,
  WorkerConfig,
  WorkerManagerConfig,
  WorkerPoolStats,
  WorkerTask,
  WorkerInfo,
  // SharedBufferLayout,
  WorkerGenerateMessage,
  WorkerResultMessage,
  WorkerErrorMessage,
  WorkerProgressMessage,
} from '../types/workers.js';
import { WalletGenerationOptions, WalletResult, ConstraintOptions, VanitySearchResult } from '../types/wallet.js';
import type { CliOptions } from '../types/cli.js';

// File path utilities for worker script location

/**
 * Manages a pool of worker threads for wallet generation
 */
export class WalletWorkerManager extends EventEmitter {
  private workers: Map<number, Worker> = new Map();
  private workerInfos: Map<number, WorkerInfo> = new Map();
  private taskQueue: WorkerTask[] = [];
  private activeTasks: Map<string, WorkerTask> = new Map();
  private taskTimeouts = new Map<string, ReturnType<typeof setTimeout>>();
  private initializing = false;
  private config: WorkerManagerConfig;
  // private sharedBuffer?: SharedArrayBuffer;
  // private bufferLayout?: SharedBufferLayout;
  private isShuttingDown = false;
  private nextWorkerId = 1;
  private nextTaskId = 1;

  constructor(config: WorkerManagerConfig) {
    super();
    this.config = {
      maxTasksPerWorker: 100,
      idleTimeout: 30000,
      progressInterval: 1000,
      debug: false,
      sharedBufferSize: 1024 * 1024, // 1MB default
      useSharedBuffer: false,
      ...config,
      workerScript: config.workerScript ?? fileURLToPath(new URL(
        import.meta.url.endsWith('.ts') ? './wallet-worker.ts' : './wallet-worker.js',
        import.meta.url,
      )),
      chainsDir: config.chainsDir ?? fileURLToPath(new URL('../chains', import.meta.url)),
      // Handle maxWorkers alias for numWorkers
      numWorkers: config.numWorkers ?? config.maxWorkers ?? 1,
    };

    // Initialize shared buffer if enabled
    // if (this.config.useSharedBuffer) {
    //   this.initializeSharedBuffer();
    // }
  }

  /**
   * Initialize the worker pool
   */
  async initialize(): Promise<void> {
    if (this.initializing || this.workers.size > 0) {
      throw new Error('Worker pool is already initialized');
    }

    this.initializing = true;
    try {
      await Promise.all(Array.from({ length: this.config.numWorkers }, () => this.createWorker()));
    } catch (error) {
      await this.shutdown();
      throw error;
    } finally {
      this.initializing = false;
    }

    this.emit('initialized', { numWorkers: this.workers.size });
  }

  /**
   * Generate a wallet using worker threads
   */
  async generateWallet(options: WalletGenerationOptions): Promise<WalletResult> {
    if (this.isShuttingDown) {
      throw new Error('Worker pool is shutting down');
    }

    return new Promise((resolve, reject) => {
      const taskId = this.generateTaskId();
      const task: WorkerTask = {
        id: taskId,
        options,
        onComplete: resolve,
        onError: reject,
        timeout: 30000, // 30 second timeout
      };

      this.queueTask(task);
    });
  }

  /**
   * Generate wallet with constraints using worker threads
   */
  async generateWithConstraints(options: ConstraintOptions): Promise<VanitySearchResult> {
    if (this.isShuttingDown) {
      throw new Error('Worker pool is shutting down');
    }

    const maxAttempts = options.maxAttempts ?? (options.mnemonic ? 1 : 1000000);
    const count = Math.max(1, Math.min(options.threads ?? this.config.numWorkers, this.config.numWorkers, maxAttempts));
    const sharedBuffer = new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT);
    const completed = new Int32Array(sharedBuffer);
    const attemptsByWorker = new Array<number>(count).fill(0);
    const totalAttempts = (): number => attemptsByWorker.reduce((sum, attempts) => sum + attempts, 0);

    return new Promise((resolve, reject) => {
      let remaining = count;
      let failedWallet: WalletResult | undefined;
      let lastError: Error | undefined;
      const finishFailure = (): void => {
        if (--remaining !== 0 || Atomics.load(completed, 0) !== 0) return;
        if (failedWallet) resolve({ found: false, attempts: totalAttempts(), wallet: failedWallet });
        else reject(lastError ?? new Error('No vanity worker returned a result'));
      };

      for (let i = 0; i < count; i++) {
        const budget = Math.floor(maxAttempts / count) + (i < maxAttempts % count ? 1 : 0);
        this.queueTask({
          id: this.generateTaskId(),
          options: { ...options, maxAttempts: budget },
          sharedBuffer,
          onComplete: (wallet, attempts) => {
            if (Atomics.load(completed, 0) !== 0) return;
            attemptsByWorker[i] = attempts ?? attemptsByWorker[i] ?? 0;
            if (wallet.error) {
              failedWallet ??= wallet;
              finishFailure();
              return;
            }

            Atomics.store(completed, 0, 1);
            this.taskQueue = this.taskQueue.filter((task) => task.sharedBuffer !== sharedBuffer);
            resolve({
              found: true,
              attempts: totalAttempts(),
              prefixMatches: wallet.prefixMatches,
              suffixMatches: wallet.suffixMatches,
              wallet,
            });
          },
          onError: (error) => {
            lastError = error;
            finishFailure();
          },
          onProgress: ({ attempts }) => {
            if (Atomics.load(completed, 0) !== 0) return;
            attemptsByWorker[i] = attempts;
            options.onProgress?.(totalAttempts());
          },
          timeout: 300000,
        });
      }
    });
  }

  /**
   * Generate wallet using multiple workers (legacy interface for CLI compatibility)
   */
  async generateWithWorkers(config: {
    numThreads: number;
    chain: string;
    options: Omit<CliOptions, 'chain'>;
    workerScript: string;
  }): Promise<WalletResult> {
    // Initialize worker pool if not already done
    if (this.workers.size === 0) {
      this.config.numWorkers = config.numThreads;
      this.config.workerScript = config.workerScript;
      await this.initialize();
    }

    // Convert CLI options to wallet generation options
    const walletOptions: WalletGenerationOptions = {
      chainId: config.chain,
      format: config.options.format,
      mnemonic: typeof config.options.mnemonic === 'string' ? config.options.mnemonic : undefined,
      numberOfAddresses: config.options.number ?? 1,
    };

    // If this is a vanity generation request, use constraints
    if (config.options.prefix || config.options.suffix || 
        config.options.prefixSensitive || config.options.suffixSensitive) {
      
      const constraintOptions: ConstraintOptions = {
        ...walletOptions,
        prefix: config.options.prefix ?? config.options.prefixSensitive,
        suffix: config.options.suffix ?? config.options.suffixSensitive,
        prefixIsCaseSensitive: !!config.options.prefixSensitive,
        suffixIsCaseSensitive: !!config.options.suffixSensitive,
        maxAttempts: 1000000, // Default max attempts
        onProgress: (attempts: number) => {
          if (attempts % 10000 === 0) {
            console.log(`Attempts: ${attempts.toLocaleString()}`);
          }
        },
      };

      const result = await this.generateWithConstraints(constraintOptions);
      const wallet = result.wallet ?? {
        addresses: [],
        error: 'No wallet generated',
      };
      return {
        ...wallet,
        found: result.found,
        attempts: result.attempts,
        ...(result.prefixMatches && { prefixMatches: result.prefixMatches }),
        ...(result.suffixMatches && { suffixMatches: result.suffixMatches }),
      };
    } else {
      // Regular wallet generation
      return await this.generateWallet(walletOptions);
    }
  }

  /**
   * Get worker pool statistics
   */
  getStats(): WorkerPoolStats {
    const activeWorkers = Array.from(this.workerInfos.values()).filter(
      info => info.state === 'busy'
    ).length;
    
    const totalCompleted = Array.from(this.workerInfos.values()).reduce(
      (sum, info) => sum + info.completedTasks, 0
    );
    
    const totalFailed = Array.from(this.workerInfos.values()).reduce(
      (sum, info) => sum + info.failedTasks, 0
    );

    return {
      totalWorkers: this.workers.size,
      activeWorkers,
      idleWorkers: this.workers.size - activeWorkers,
      tasksCompleted: totalCompleted,
      tasksFailed: totalFailed,
      averageTaskDuration: 0, // TODO: Calculate average
      initialized: this.workers.size > 0 && !this.isShuttingDown,
      totalTasksCompleted: totalCompleted,
      queuedTasks: this.taskQueue.length,
    };
  }

  /**
   * Get worker pool status (alias for getStats for backward compatibility)
   */
  getStatus(): WorkerPoolStats {
    return this.getStats();
  }

  /**
   * Shutdown the worker pool
   */
  async shutdown(): Promise<void> {
    if (this.isShuttingDown) {
      return;
    }

    this.isShuttingDown = true;

    // Cancel pending tasks
    for (const task of this.taskQueue) {
      if (task.onError) {
        task.onError(new Error('Worker pool is shutting down'));
      }
    }
    this.taskQueue = [];
    for (const task of this.activeTasks.values()) {
      task.onError?.(new Error('Worker pool is shutting down'));
    }
    for (const timeout of this.taskTimeouts.values()) clearTimeout(timeout);
    this.taskTimeouts.clear();
    this.activeTasks.clear();

    // Terminate all workers
    await Promise.allSettled(Array.from(this.workers.values(), (worker) => worker.terminate()));
    
    this.workers.clear();
    this.workerInfos.clear();
    this.activeTasks.clear();

    this.emit('shutdown');
  }

  /**
   * Create a new worker thread
   */
  private async createWorker(): Promise<void> {
    const workerId = this.nextWorkerId++;
    const workerConfig: WorkerConfig = {
      id: workerId,
      chainsDir: this.config.chainsDir ?? fileURLToPath(new URL('../chains', import.meta.url)),
      debug: this.config.debug ?? false,
      progressInterval: this.config.progressInterval ?? 1000,
    };

    const script = this.config.workerScript;
    if (!script) throw new Error('Worker script is not configured');
    const worker = new Worker(script, {
      workerData: workerConfig,
    });

    // Set up worker event handlers
    worker.on('message', (message: WorkerMessage) => {
      this.handleWorkerMessage(workerId, message);
    });

    worker.on('error', (error) => {
      this.handleWorkerError(
        workerId,
        error instanceof Error ? error : new Error(String(error))
      );
    });

    worker.on('exit', (code) => {
      this.handleWorkerExit(workerId, code);
    });

    // Store worker and info
    this.workers.set(workerId, worker);
    this.workerInfos.set(workerId, {
      id: workerId,
      state: 'initializing',
      completedTasks: 0,
      failedTasks: 0,
      startTime: Date.now(),
      lastActivity: Date.now(),
    });

    // Wait for worker initialization
    await this.waitForWorkerInit(workerId);
  }

  /**
   * Wait for worker to initialize
   */
  private waitForWorkerInit(workerId: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        clearInterval(poll);
        reject(new Error(`Worker ${workerId} initialization timeout`));
      }, 10000);

      const poll = setInterval(() => {
        const info = this.workerInfos.get(workerId);
        if (info?.state === 'initializing') return;
        clearInterval(poll);
        clearTimeout(timeout);
        if (info?.state === 'idle' || info?.state === 'busy') {
          resolve();
        } else {
          reject(new Error(`Worker ${workerId} failed to initialize`));
        }
      }, 25);
    });
  }

  /**
   * Handle messages from worker threads
   */
  private handleWorkerMessage(workerId: number, message: WorkerMessage): void {
    const workerInfo = this.workerInfos.get(workerId);
    if (!workerInfo) return;

    workerInfo.lastActivity = Date.now();

    switch (message.type) {
      case 'init':
        workerInfo.state = 'idle';
        this.processNextTask();
        break;

      case 'result':
        this.handleWorkerResult(workerId, message as WorkerResultMessage);
        break;

      case 'error':
        this.handleWorkerErrorMessage(workerId, message as WorkerErrorMessage);
        break;

      case 'progress':
        this.handleWorkerProgress(message as WorkerProgressMessage);
        break;

      case 'terminate':
        workerInfo.state = 'terminated';
        break;
    }
  }

  /**
   * Handle worker result message
   */
  private handleWorkerResult(workerId: number, message: WorkerResultMessage): void {
    const workerInfo = this.workerInfos.get(workerId);
    if (workerInfo?.currentTaskId !== message.id) return;
    workerInfo.state = 'idle';
    workerInfo.completedTasks++;
    workerInfo.currentTaskId = undefined;
    this.takeTask(message.id)?.onComplete?.(message.result, message.attempts);
    this.processNextTask();
  }

  /**
   * Handle worker error message
   */
  private handleWorkerErrorMessage(workerId: number, message: WorkerErrorMessage): void {
    const workerInfo = this.workerInfos.get(workerId);
    if (message.id === 'init' && workerInfo?.state === 'initializing') {
      workerInfo.state = 'error';
      return;
    }
    if (workerInfo?.currentTaskId !== message.id) return;
    workerInfo.state = 'idle';
    workerInfo.failedTasks++;
    workerInfo.currentTaskId = undefined;
    this.takeTask(message.id)?.onError?.(new Error(message.error));
    this.processNextTask();
  }

  /**
   * Handle worker progress message
   */
  private handleWorkerProgress(message: WorkerProgressMessage): void {
    this.activeTasks.get(message.id)?.onProgress?.(message);
  }

  /**
   * Handle worker errors
   */
  private handleWorkerError(workerId: number, error: Error): void {
    const workerInfo = this.workerInfos.get(workerId);
    if (workerInfo) {
      workerInfo.state = 'error';
      if (workerInfo.currentTaskId) {
        this.takeTask(workerInfo.currentTaskId)?.onError?.(error);
      }
    }

    this.emit('workerError', { workerId, error });
  }

  /**
   * Handle worker exit
   */
  private handleWorkerExit(workerId: number, code: number): void {
    const workerInfo = this.workerInfos.get(workerId);
    if (workerInfo?.currentTaskId) {
      this.takeTask(workerInfo.currentTaskId)?.onError?.(new Error(`Wallet worker exited (status ${code})`));
    }
    this.workerInfos.delete(workerId);
    this.workers.delete(workerId);
    this.emit('workerExit', { workerId, code });
    if (!this.isShuttingDown && !this.initializing) {
      void this.createWorker().catch((error: unknown) => {
        this.emit('workerError', { workerId, error });
        void this.shutdown();
      });
    }
  }

  private takeTask(id: string): WorkerTask | undefined {
    const timeout = this.taskTimeouts.get(id);
    if (timeout) clearTimeout(timeout);
    this.taskTimeouts.delete(id);
    const task = this.activeTasks.get(id);
    this.activeTasks.delete(id);
    return task;
  }

  /**
   * Queue a task for execution
   */
  private queueTask(task: WorkerTask): void {
    this.taskQueue.push(task);
    this.processNextTask();
  }

  /**
   * Process the next task in the queue
   */
  private processNextTask(): void {
    if (this.taskQueue.length === 0 || this.isShuttingDown) {
      return;
    }

    // Find an idle worker
    const idleWorker = Array.from(this.workerInfos.entries()).find(
      ([, info]) => info.state === 'idle'
    );

    if (!idleWorker) {
      return; // No idle workers available
    }

    const [workerId, workerInfo] = idleWorker;
    const worker = this.workers.get(workerId);
    const task = this.taskQueue.shift();

    if (!worker || !task) {
      return;
    }

    // Update worker state
    workerInfo.state = 'busy';
    workerInfo.currentTaskId = task.id;

    // Store active task
    this.activeTasks.set(task.id, task);

    // Send task to worker (remove non-serializable properties)
    const serializableOptions: ConstraintOptions = { ...task.options };
    delete serializableOptions.onProgress;
    const message: WorkerGenerateMessage = {
      type: 'generate',
      id: task.id,
      workerId,
      timestamp: Date.now(),
      options: serializableOptions,
      sharedBuffer: task.sharedBuffer,
    };

    worker.postMessage(message);

    // Set task timeout
    if (task.timeout) {
      const timeout = setTimeout(() => {
        this.takeTask(task.id)?.onError?.(new Error('Task timeout'));
        void worker.terminate();
      }, task.timeout);
      this.taskTimeouts.set(task.id, timeout);
    }
  }

  /**
   * Initialize shared buffer for worker communication
   */
  // private initializeSharedBuffer(): void {
  //   const size = this.config.sharedBufferSize || 1024 * 1024;
  //   this.sharedBuffer = new SharedArrayBuffer(size);
    
  //   this.bufferLayout = {
  //     size,
  //     statusOffset: 0,
  //     attemptsOffset: this.config.numWorkers * 4,
  //     foundOffset: this.config.numWorkers * 8,
  //     resultOffset: this.config.numWorkers * 12,
  //   };
  // }

  /**
   * Generate a unique task ID
   */
  private generateTaskId(): string {
    return `task_${this.nextTaskId++}_${Date.now()}`;
  }
}
