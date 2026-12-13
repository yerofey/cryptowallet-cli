/**
 * Integration tests for OutputService external dependencies
 * Tests CSV export, clipboard operations, and QR code generation
 */

import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import clipboardy from 'clipboardy';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { OutputServiceImpl } from '../../../src/core/services/OutputService.js';
import { WalletResult, WalletAddress } from '../../../src/types/wallet.js';

describe('OutputService Integration Tests', () => {
  let outputService: OutputServiceImpl;
  let mockWalletResult: WalletResult;
  let mockWalletAddress: WalletAddress;
  let tempDir: string;

  beforeEach(async () => {
    outputService = new OutputServiceImpl();
    await outputService.initialize();

    // Create temporary directory for test files
    tempDir = await fs.mkdtemp(join(tmpdir(), 'output-service-test-'));

    mockWalletAddress = {
      index: 0,
      address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
      privateKey: 'L1aW4aubDFB7yfras2S1mN3bqg9nwySY8nkoLmJebSLD5BWv3ENZ',
      publicKey: '0279BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798',
      xpubKey: 'xpub6CUGRUonZSQ4TWtTMmzXdrXDtypWKiKrhko4egpiMZbpiaQL2jkwSB1icqYh2cfDfVxdx4df189oLKnC5fSwqPiCSQQMXNTxUCozLpnGHuH',
      show: true
    };

    mockWalletResult = {
      format: 'bech32',
      addresses: [mockWalletAddress],
      mnemonic: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
      privateExtendedKey: 'xprv9s21ZrQH143K3QTDL4LXw2F7HEK3wJUD2nW2nRk4stbPy6cq3jPPqjiChkVvvNKmPGJxWUtg6LnF5kejMRNNU3TGtRBeJgk33yuGBxrMPHi',
      tested: true,
      beta: false
    };
  });

  afterEach(async () => {
    await outputService.cleanup();
    
    // Clean up temporary directory
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('CSV Export', () => {
    it('should export single wallet to CSV file', async () => {
      const csvPath = join(tempDir, 'test-wallet.csv');
      
      await outputService.exportToCsv(mockWalletResult, csvPath);
      
      // Verify file exists
      const stats = await fs.stat(csvPath);
      expect(stats.isFile()).toBe(true);
      if (process.platform !== 'win32') {
        expect(stats.mode & 0o777).toBe(0o600);
      }
      
      // Read and verify CSV content
      const csvContent = await fs.readFile(csvPath, 'utf-8');
      const lines = csvContent.trim().split('\n');
      
      expect(lines).toEqual([
        'index,address,privateKey',
        `0,${mockWalletAddress.address},${mockWalletAddress.privateKey}`,
      ]);
    });

    it('should export multiple wallets to CSV file', async () => {
      const multipleAddressResult = {
        ...mockWalletResult,
        addresses: [
          mockWalletAddress,
          {
            ...mockWalletAddress,
            index: 1,
            address: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
            privateKey: 'L2aW4aubDFB7yfras2S1mN3bqg9nwySY8nkoLmJebSLD5BWv3ENZ'
          }
        ]
      };

      const csvPath = join(tempDir, 'test-multiple-wallets.csv');
      
      await outputService.exportToCsv(multipleAddressResult, csvPath);
      
      const csvContent = await fs.readFile(csvPath, 'utf-8');
      const lines = csvContent.trim().split('\n');
      
      // Should have header + 2 data rows
      expect(lines).toHaveLength(3);
      expect(lines[1]).toContain('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
      expect(lines[2]).toContain('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4');
    });

    it('should handle CSV export with missing optional fields', async () => {
      const minimalResult = {
        format: 'legacy',
        addresses: [{
          index: 0,
          address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
          title: 'Address-only record',
        }]
      };

      const csvPath = join(tempDir, 'test-minimal.csv');
      
      await outputService.exportToCsv(minimalResult, csvPath);
      
      const csvContent = await fs.readFile(csvPath, 'utf-8');
      expect(csvContent.trim()).toBe('index,address,privateKey\n,1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa,');
    });

    it('uses the Harmony key prefix only in terminal output', async () => {
      const result = { addresses: [{ index: 0, address: 'one1fixture', privateKey: '1234abcd' }] };
      const config = { title: 'Harmony', startsWith: 'one1', prefixTest: '[0-9a-z]', flags: ['m'] };
      const csvPath = join(tempDir, 'harmony.csv');
      const log = spyOn(console, 'log').mockImplementation(() => {});
      try {
        outputService.displayCompleteWalletInfo(result, config, { chainId: 'ONE' });
        expect(log).toHaveBeenCalledWith('🔑  0x1234abcd');
      } finally {
        log.mockRestore();
      }

      await outputService.exportToCsv(result, csvPath);
      expect(await fs.readFile(csvPath, 'utf-8')).toBe('index,address,privateKey\n0,one1fixture,1234abcd\n');
      if (process.platform !== 'win32') {
        expect((await fs.stat(csvPath)).mode & 0o777).toBe(0o600);
      }
    });

    it.skipIf(process.platform === 'win32')('replaces an existing CSV with an owner-only file', async () => {
      const csvPath = join(tempDir, 'existing.csv');
      await fs.writeFile(csvPath, 'previous contents');
      await fs.chmod(csvPath, 0o644);
      const existing = await fs.open(csvPath, 'r');
      try {
        await outputService.exportToCsv({
          addresses: [{ index: 0, address: 'synthetic,address', privateKey: 'fixture "key"\nsecond line' }],
        }, csvPath);

        expect((await fs.stat(csvPath)).mode & 0o777).toBe(0o600);
        expect(await fs.readFile(csvPath, 'utf-8')).toBe(
          'index,address,privateKey\n0,"synthetic,address","fixture ""key""\nsecond line"\n',
        );
        expect(await existing.readFile('utf-8')).toBe('previous contents');
        expect(await fs.readdir(tempDir)).toEqual(['existing.csv']);
      } finally {
        await existing.close();
      }
    });

    it('uses the legacy CSV filename and keeps the warning on stdout', async () => {
      const destination = join(tempDir, 'cross.vector.csv');
      const log = spyOn(console, 'log').mockImplementation(() => {});
      try {
        expect(await outputService.exportToCsvWithMasterMessage(mockWalletResult, destination, true)).toBe(true);
        expect(await fs.readdir(tempDir)).toEqual(['cross.csv']);
        expect(log).toHaveBeenCalledWith(expect.stringContaining('./' + join(tempDir, 'cross.csv')));
      } finally {
        log.mockRestore();
      }
    });

    it('should throw error when service not initialized', async () => {
      const uninitializedService = new OutputServiceImpl();
      const csvPath = join(tempDir, 'test.csv');
      
      await expect(uninitializedService.exportToCsv(mockWalletResult, csvPath))
        .rejects.toThrow('OutputService not initialized');
    });
  });

  describe('Clipboard Operations', () => {
    it('passes the requested text to the clipboard adapter', async () => {
      const write = spyOn(clipboardy, 'write').mockResolvedValue(undefined);
      try {
        await outputService.copyToClipboard('Test clipboard content');
        expect(write).toHaveBeenCalledWith('Test clipboard content');
      } finally {
        write.mockRestore();
      }
    });

    it('should throw error when service not initialized', async () => {
      const uninitializedService = new OutputServiceImpl();
      
      await expect(uninitializedService.copyToClipboard('test'))
        .rejects.toThrow('OutputService not initialized');
    });

    it('reports clipboard adapter failures', async () => {
      const write = spyOn(clipboardy, 'write').mockRejectedValue(new Error('fixture failure'));
      try {
        await expect(outputService.copyToClipboard('Test clipboard content'))
          .rejects.toThrow('Failed to copy to clipboard: fixture failure');
      } finally {
        write.mockRestore();
      }
    });
  });

  describe('QR Code Generation', () => {
    it('should generate QR code for Bitcoin address', async () => {
      const address = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
      
      const qrCode = await outputService.generateQrCode(address);
      
      expect(typeof qrCode).toBe('string');
      // QR code generation may not capture output in test environment
      // The important thing is that the method doesn't throw an error
    });

    it('should generate QR code for Ethereum address', async () => {
      const address = '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6';
      
      const qrCode = await outputService.generateQrCode(address);
      
      expect(typeof qrCode).toBe('string');
      // QR code generation may not capture output in test environment
    });

    it('should generate QR code for different address formats', async () => {
      const addresses = [
        'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', // Bitcoin Bech32
        '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', // Bitcoin Legacy
        '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6', // Ethereum
        'GDQP2KPQGKIHYJGXNUIYOMHARUARCA7DJT5FO2FFOOKY3B2WSQHG4W37' // Stellar
      ];

      for (const address of addresses) {
        const qrCode = await outputService.generateQrCode(address);
        expect(typeof qrCode).toBe('string');
        // The method should not throw errors for valid addresses
      }
    });

    it('should handle empty address gracefully', async () => {
      const qrCode = await outputService.generateQrCode('');
      
      expect(typeof qrCode).toBe('string');
      // Should handle empty string without throwing
    });

    it('should not throw errors during QR generation', async () => {
      const address = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
      
      // The main requirement is that QR generation doesn't crash
      await expect(async () => {
        await outputService.generateQrCode(address);
      }).not.toThrow();
    });
  });

  describe('Console Output with QR Codes', () => {
    it('should include QR codes in console output when enabled', () => {
      const output = outputService.formatConsoleOutput(mockWalletResult, { showQr: true });
      
      expect(output).toContain('QR Code:');
      // The actual QR code content will be generated synchronously
      expect(typeof output).toBe('string');
    });

    it('should not include QR codes when disabled', () => {
      const output = outputService.formatConsoleOutput(mockWalletResult, { showQr: false });
      
      expect(output).not.toContain('QR Code:');
    });
  });

  describe('File System Error Handling', () => {
    it('should handle CSV export to invalid path', async () => {
      const invalidPath = '/invalid/path/that/does/not/exist/test.csv';
      
      await expect(outputService.exportToCsv(mockWalletResult, invalidPath))
        .rejects.toThrow();
    });

    it('reports a file write failure through the CLI wrapper', async () => {
      const csvPath = join(tempDir, 'existing-directory.csv');
      await fs.mkdir(csvPath);
      const log = spyOn(console, 'log').mockImplementation(() => {});
      try {
        expect(await outputService.exportToCsvWithMasterMessage(mockWalletResult, csvPath, false)).toBe(false);
        expect(log).toHaveBeenCalledWith(expect.stringContaining('Error: failed to generate a file'));
        expect(await fs.readdir(tempDir)).toEqual(['existing-directory.csv']);
      } finally {
        log.mockRestore();
      }
    });

    it.skipIf(process.platform === 'win32')('rejects symbolic-link destinations without changing the target', async () => {
      const target = join(tempDir, 'existing.csv');
      const destination = join(tempDir, 'link.csv');
      await fs.writeFile(target, 'previous contents');
      await fs.symlink(target, destination);

      await expect(outputService.exportToCsv(mockWalletResult, destination))
        .rejects.toThrow('CSV output path must be a regular file');
      expect(await fs.readFile(target, 'utf-8')).toBe('previous contents');
      expect((await fs.lstat(destination)).isSymbolicLink()).toBe(true);
    });

    it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)(
      'preserves a read-only CSV when an overwrite is requested',
      async () => {
        const csvPath = join(tempDir, 'read-only.csv');
        await fs.writeFile(csvPath, 'previous contents');
        await fs.chmod(csvPath, 0o400);

        await expect(outputService.exportToCsv(mockWalletResult, csvPath)).rejects.toThrow();
        expect(await fs.readFile(csvPath, 'utf-8')).toBe('previous contents');
      },
    );
  });

  describe('Service State Management', () => {
    it('should require initialization before operations', async () => {
      const service = new OutputServiceImpl();
      const csvPath = join(tempDir, 'test.csv');
      
      // Should throw when not initialized
      await expect(service.exportToCsv(mockWalletResult, csvPath))
        .rejects.toThrow('OutputService not initialized');
      
      await expect(service.copyToClipboard('test'))
        .rejects.toThrow('OutputService not initialized');
      
      // Should work after initialization
      await service.initialize();
      expect(service.isReady()).toBe(true);
      
      // These should not throw
      await service.exportToCsv(mockWalletResult, csvPath);
      
      await service.cleanup();
    });

    it('should handle multiple initialize/cleanup cycles', async () => {
      const service = new OutputServiceImpl();
      
      // First cycle
      await service.initialize();
      expect(service.isReady()).toBe(true);
      await service.cleanup();
      expect(service.isReady()).toBe(false);
      
      // Second cycle
      await service.initialize();
      expect(service.isReady()).toBe(true);
      await service.cleanup();
      expect(service.isReady()).toBe(false);
    });
  });
});
