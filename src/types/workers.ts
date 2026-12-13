/**
 * Worker thread communication types and interfaces
 */

import { WalletGenerationOptions, WalletResult } from './wallet.js';

/**
 * Message types for worker thread communication
 */
export type WorkerMessageType = 
  | 'init'
  | 'generate'
  | 'result'
  | 'error'
  | 'progress'
  | 'terminate';

/**
 * Base worker message interface
 */
export interface BaseWorkerMessage {
  /** Message type */
  type: WorkerMessageType;
  /** Unique message ID for correlation */
  id: string;
  /** Worker ID */
  workerId: number;
  /** Timestamp */
  timestamp: number;
}

/**
 * Worker initialization message
 */
export interface WorkerInitMessage extends BaseWorkerMessage {
  type: 'init';
  /** Worker configuration */
  config: WorkerConfig;
}

/**
 * Worker generation request message
 */
export interface WorkerGenerateMessage extends BaseWorkerMessage {
  type: 'generate';
  /** Generation options */
  options: WalletGenerationOptions;
  /** Shared buffer for communication (optional) */
  sharedBuffer?: SharedArrayBuffer;
}

/**
 * Worker result message
 */
export interface WorkerResultMessage extends BaseWorkerMessage {
  type: 'result';
  /** Generation result */
  result: WalletResult;
  /** Number of attempts made */
  attempts: number;
  /** Generation time in milliseconds */
  duration: number;
}

/**
 * Worker error message
 */
export interface WorkerErrorMessage extends BaseWorkerMessage {
  type: 'error';
  /** Error message */
  error: string;
  /** Error code */
  code?: string;
  /** Error context */
  context?: Record<string, unknown>;
}

/**
 * Worker progress message
 */
export interface WorkerProgressMessage extends BaseWorkerMessage {
  type: 'progress';
  /** Current attempt number */
  attempts: number;
  /** Generation rate (attempts per second) */
  rate: number;
  /** Elapsed time in milliseconds */
  elapsed: number;
}

/**
 * Worker termination message
 */
export interface WorkerTerminateMessage extends BaseWorkerMessage {
  type: 'terminate';
  /** Reason for termination */
  reason?: string;
}

/**
 * Union type for all worker messages
 */
export type WorkerMessage = 
  | WorkerInitMessage
  | WorkerGenerateMessage
  | WorkerResultMessage
  | WorkerErrorMessage
  | WorkerProgressMessage
  | WorkerTerminateMessage;

/**
 * Worker configuration
 */
export interface WorkerConfig {
  /** Worker ID */
  id: number;
  /** Chain configurations directory */
  chainsDir: string;
  /** Debug mode */
  debug?: boolean;
  /** Progress reporting interval in milliseconds */
  progressInterval?: number;
}

/**
 * Worker thread data for generation
 */
export interface WorkerData {
  /** Worker ID */
  workerId: number;
  /** Chain identifier */
  chainId: string;
  /** Generation options */
  options: WalletGenerationOptions;
  /** Shared buffer for inter-worker communication */
  sharedBuffer?: SharedArrayBuffer;
  /** Worker configuration */
  config: WorkerConfig;
}

/**
 * Worker pool configuration
 */
export interface WorkerPoolConfig {
  /** Number of worker threads */
  numWorkers: number;
  /** Maximum number of worker threads (alias for numWorkers) */
  maxWorkers?: number;
  /** Maximum number of tasks per worker */
  maxTasksPerWorker?: number;
  /** Worker idle timeout in milliseconds */
  idleTimeout?: number;
  /** Progress reporting interval */
  progressInterval?: number;
  /** Enable debug logging */
  debug?: boolean;
}

/**
 * Worker pool statistics
 */
export interface WorkerPoolStats {
  /** Total number of workers */
  totalWorkers: number;
  /** Number of active workers */
  activeWorkers: number;
  /** Number of idle workers */
  idleWorkers: number;
  /** Total tasks completed */
  tasksCompleted: number;
  /** Total tasks failed */
  tasksFailed: number;
  /** Average task duration in milliseconds */
  averageTaskDuration: number;
  /** Whether the worker pool is initialized */
  initialized?: boolean;
  /** Total tasks completed (alias for tasksCompleted) */
  totalTasksCompleted?: number;
  /** Number of queued tasks waiting to be processed */
  queuedTasks?: number;
}

/**
 * Worker task definition
 */
export interface WorkerTask {
  /** Unique task ID */
  id: string;
  /** Generation options */
  options: WalletGenerationOptions;
  /** Cancellation flag shared by workers participating in one search */
  sharedBuffer?: SharedArrayBuffer;
  /** Task priority (higher = more priority) */
  priority?: number;
  /** Maximum execution time in milliseconds */
  timeout?: number;
  /** Callback for task completion */
  onComplete?: (result: WalletResult, attempts?: number) => void;
  /** Callback for task error */
  onError?: (error: Error) => void;
  /** Callback for task progress */
  onProgress?: (progress: WorkerProgressMessage) => void;
}

/**
 * Worker state
 */
export type WorkerState = 
  | 'initializing'
  | 'idle'
  | 'busy'
  | 'error'
  | 'terminating'
  | 'terminated';

/**
 * Worker information
 */
export interface WorkerInfo {
  /** Worker ID */
  id: number;
  /** Current state */
  state: WorkerState;
  /** Current task ID (if busy) */
  currentTaskId?: string | undefined;
  /** Number of completed tasks */
  completedTasks: number;
  /** Number of failed tasks */
  failedTasks: number;
  /** Worker start time */
  startTime: number;
  /** Last activity time */
  lastActivity: number;
}

/**
 * Shared buffer layout for worker communication
 */
export interface SharedBufferLayout {
  /** Buffer size in bytes */
  size: number;
  /** Offset for worker status flags */
  statusOffset: number;
  /** Offset for attempt counters */
  attemptsOffset: number;
  /** Offset for found flags */
  foundOffset: number;
  /** Offset for result data */
  resultOffset: number;
}

/**
 * Worker manager configuration
 */
export interface WorkerManagerConfig extends WorkerPoolConfig {
  /** Shared buffer size in bytes */
  sharedBufferSize?: number;
  /** Enable shared buffer communication */
  useSharedBuffer?: boolean;
  /** Worker script path */
  workerScript?: string;
  /** Directory containing chain configs used by workers */
  chainsDir?: string;
}
