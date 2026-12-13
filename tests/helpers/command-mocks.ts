/**
 * Shared Bun mocks for CLI command tests.
 */
import { mock } from 'bun:test';
import { WalletGenerationService } from '../../src/core/wallet/WalletGenerationService.js';
import { WalletGeneratorFactory } from '../../src/core/wallet/WalletGeneratorFactory.js';
import { ChainConfigService } from '../../src/core/chain/ChainConfigService.js';
import { OutputServiceImpl } from '../../src/core/services/OutputService.js';
import type { OutputService } from '../../src/types/services.js';

export function createMockWalletService() {
  return Object.assign(new WalletGenerationService(new ChainConfigService(), new WalletGeneratorFactory()), {
    isChainSupported: mock<WalletGenerationService['isChainSupported']>(),
    getAvailableFormats: mock<WalletGenerationService['getAvailableFormats']>(),
    validateMnemonic: mock<WalletGenerationService['validateMnemonic']>(),
    validateGenerationOptions: mock<WalletGenerationService['validateGenerationOptions']>(),
    generateWallet: mock<WalletGenerationService['generateWallet']>(),
    getGeneratorCapabilities: mock<WalletGenerationService['getGeneratorCapabilities']>(),
  });
}

export function createMockChainService() {
  const service = new ChainConfigService();
  return Object.assign(service, {
    resolveChainId: mock<ChainConfigService['resolveChainId']>(),
    loadChainConfig: mock<ChainConfigService['loadChainConfig']>(),
    resolveChainFormat: mock(service.resolveChainFormat.bind(service)),
    getAllSupportedChains: mock<ChainConfigService['getAllSupportedChains']>(),
    getAvailableFormats: mock<ChainConfigService['getAvailableFormats']>(),
  });
}

export function createMockOutputService() {
  return Object.assign(new OutputServiceImpl(), {
    initialize: mock<OutputService['initialize']>(),
    cleanup: mock<OutputService['cleanup']>(),
    isReady: mock<OutputService['isReady']>(),
    shouldUseMultiThreading: mock<OutputService['shouldUseMultiThreading']>(),
    calculateOptimalThreadCount: mock<OutputService['calculateOptimalThreadCount']>(),
    displayThreadInfo: mock<OutputService['displayThreadInfo']>(),
    displayCompleteWalletInfo: mock<OutputService['displayCompleteWalletInfo']>(),
    exportToCsv: mock<OutputService['exportToCsv']>(),
    exportToCsvWithMasterMessage: mock<OutputService['exportToCsvWithMasterMessage']>(),
    copyToClipboard: mock<OutputService['copyToClipboard']>(),
    formatForClipboard: mock<OutputService['formatForClipboard']>(),
    formatError: mock<OutputService['formatError']>(),
    formatSuccess: mock<OutputService['formatSuccess']>(),
    displayError: mock<OutputService['displayError']>(),
  });
}

export function setupDefaultCommandMocks(
  wallet: ReturnType<typeof createMockWalletService>,
  chain: ReturnType<typeof createMockChainService>,
  output: ReturnType<typeof createMockOutputService>
): void {
  chain.resolveChainId.mockResolvedValue('BTC');
  chain.loadChainConfig.mockResolvedValue({
    title: 'Bitcoin',
    network: 'Bitcoin-like',
    startsWith: 'bc1',
    prefixTest: '[a-z0-9]',
    flags: ['m', 'n', 'p', 's'],
    apps: ['any compatible wallet app'],
  });

  output.initialize.mockResolvedValue(undefined);
  output.cleanup.mockResolvedValue(undefined);
  output.isReady.mockReturnValue(true);
  output.shouldUseMultiThreading.mockReturnValue(false);
  output.calculateOptimalThreadCount.mockReturnValue(1);
  output.formatError.mockReturnValue('❌ Error: test error');
  output.formatSuccess.mockReturnValue('✅ test success');
  output.formatForClipboard.mockReturnValue('clipboard text');
  output.displayCompleteWalletInfo.mockReturnValue(false);
  output.exportToCsvWithMasterMessage.mockResolvedValue(true);

  wallet.getAvailableFormats.mockResolvedValue(['bech32', 'legacy']);
  wallet.validateMnemonic.mockResolvedValue(true);
  wallet.validateGenerationOptions.mockResolvedValue({ isValid: true, errors: [] });
}
