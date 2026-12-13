/**
 * Main types export file
 * Provides centralized access to all TypeScript type definitions
 */

// Chain-related types
export * from './chain.js';

// Wallet-related types
export * from './wallet.js';

// CLI-related types
export * from './cli.js';

// SDK-related types
export * from './sdk.js';

// Error types
export * from './errors.js';

// Worker thread types
export * from './workers.js';

// Service layer types
export * from './services.js';

// Generator interfaces
export * from './generators.js';

// Validation utilities
export * from './validation.js';

/**
 * Common utility types
 */

/** Represents a function that can be called with no arguments */
export type VoidFunction = () => void;

/** Represents an async function that can be called with no arguments */
export type AsyncVoidFunction = () => Promise<void>;

/** Represents a callback function with a single parameter */
export type Callback<T> = (value: T) => void;

/** Represents an async callback function with a single parameter */
export type AsyncCallback<T> = (value: T) => Promise<void>;

/** Makes all properties of T optional recursively */
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

/** Makes all properties of T required recursively */
export type DeepRequired<T> = {
  [P in keyof T]-?: T[P] extends object ? DeepRequired<T[P]> : T[P];
};

/** Extracts the return type of a Promise */
export type PromiseReturnType<T> = T extends Promise<infer U> ? U : never;

/** Creates a type with only the specified keys from T */
export type Pick<T, K extends keyof T> = {
  [P in K]: T[P];
};

/** Creates a type with all keys from T except the specified keys */
export type Omit<T, K extends keyof T> = Pick<T, Exclude<keyof T, K>>;

/** Version information */
export interface VersionInfo {
  /** Package version */
  version: string;
  /** Build timestamp */
  buildTime: string;
  /** Git commit hash */
  commit?: string;
  /** Node.js version */
  nodeVersion: string;
}