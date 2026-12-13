/**
 * Main SDK entry point for cryptowallet-cli v2.0 (TypeScript rewrite)
 * This file exports the public API for programmatic usage
 */

// Main SDK classes
export { CryptoWalletSDK } from './CryptoWalletSDK.js';
export { ChainConfigSDK } from './ChainConfigSDK.js';

// SDK types and interfaces
export type {
  SDKWalletOptions,
  SDKMnemonicOptions,
  SDKValidationOptions,
  SDKConfig,
  SDKInitResult,
  SDKResponse,
  SDKWalletResponse,
  SDKChainListResponse,
  SDKChainInfoResponse,
  SDKMnemonicValidationResponse,
  SDKChainInfo,
  SDKFeature,
  SDKEventType,
  SDKEventData,
  SDKEventListener
} from '../types/sdk.js';

// Re-export core types that are useful for SDK users
export type {
  WalletResult,
  WalletAddress,
  ChainConfig,
  ChainFormat
} from '../types/index.js';

// SDK version
export { PACKAGE_VERSION as SDK_VERSION } from '../version.js';