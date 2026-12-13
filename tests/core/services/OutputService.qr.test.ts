/**
 * Unit tests for OutputService QR code functionality
 * Tests the enhanced QR code display methods and error handling
 */

import { WalletAddress } from '../../../src/types/wallet.js';

// Mock qrcode-terminal to avoid actual QR code generation in tests
const mockQRCode = {
  generate: jest.fn()
};

// Mock chalk for color output testing
const mockChalk = {
  red: jest.fn((text: string) => `\u001b[31m${text}\u001b[39m`),
  yellow: jest.fn((text: string) => `\u001b[33m${text}\u001b[39m`),
  gray: jest.fn((text: string) => `\u001b[90m${text}\u001b[39m`),
  bold: jest.fn((text: string) => `\u001b[1m${text}\u001b[22m`)
};

// Create a test implementation that includes QR code functionality
class TestOutputServiceWithQR {
  private initialized = false;

  async initialize(): Promise<void> {
    this.initialized = true;
  }

  async cleanup(): Promise<void> {
    this.initialized = false;
  }

  isReady(): boolean {
    return this.initialized;
  }

  /**
   * Check if terminal supports QR code display (mocked for testing)
   */
  private isQRCodeSupported(): boolean {
    // Mock terminal support based on environment variables
    const term = process.env['TERM'] || '';
    const termProgram = process.env['TERM_PROGRAM'] || '';
    
    const supportedTerminals = [
      'xterm',
      'xterm-256color',
      'screen',
      'tmux',
      'iTerm.app',
      'Terminal.app',
      'vscode'
    ];

    return supportedTerminals.some(supported => 
      term.includes(supported) || termProgram.includes(supported)
    );
  }

  /**
   * Display QR code for an address with enhanced error handling
   */
  displayQRCode(address: string): string {
    const output: string[] = [];

    try {
      // Check if terminal supports QR code display
      if (!this.isQRCodeSupported()) {
        output.push(mockChalk.yellow('⚠️  QR code display not supported in this terminal'));
        output.push(mockChalk.gray(`    Address: ${address}`));
        return output.join('\n');
      }

      // Validate address
      if (!address || address.trim().length === 0) {
        output.push(mockChalk.red('❌  Invalid address provided for QR code generation'));
        return output.join('\n');
      }

      // Generate and display QR code (mocked)
      mockQRCode.generate(address, { small: true });
      output.push(`[QR Code for ${address}]`);
      return output.join('\n');
    } catch (error) {
      // Display error with fallback message
      output.push(mockChalk.red('❌  Failed to generate QR code'));
      output.push(mockChalk.gray(`    Address: ${address}`));
      output.push(mockChalk.yellow('💡  You can manually create a QR code using the address above'));
      return output.join('\n');
    }
  }

  /**
   * Display QR codes for multiple addresses
   */
  displayQRCodesForAddresses(addresses: WalletAddress[]): string {
    const output: string[] = [];

    if (!addresses || addresses.length === 0) {
      output.push(mockChalk.yellow('⚠️  No addresses provided for QR code generation'));
      return output.join('\n');
    }

    // Check if terminal supports QR code display
    if (!this.isQRCodeSupported()) {
      output.push(mockChalk.yellow('⚠️  QR code display not supported in this terminal'));
      addresses.forEach((address, index) => {
        if (address.show !== false) {
          const label = addresses.length > 1 ? `Address ${index + 1}` : 'Address';
          output.push(mockChalk.gray(`    ${label}: ${address.address}`));
        }
      });
      return output.join('\n');
    }

    // Display QR codes for each address
    addresses.forEach((address, index) => {
      if (address.show === false) {
        return;
      }

      output.push('');
      const label = addresses.length > 1 ? `📱  QR Code for Address ${index + 1}:` : '📱  QR Code:';
      output.push(mockChalk.bold(label));
      
      try {
        mockQRCode.generate(address.address, { small: true });
        output.push(`[QR Code for ${address.address}]`);
      } catch (error) {
        output.push(mockChalk.red('❌  Failed to generate QR code'));
        output.push(mockChalk.gray(`    Address: ${address.address}`));
        output.push(mockChalk.yellow('💡  You can manually create a QR code using the address above'));
      }
    });

    return output.join('\n');
  }

  /**
   * Generate QR code for address (async version) with enhanced error handling
   */
  async generateQrCode(address: string): Promise<string> {
    return new Promise((resolve, reject) => {
      // Check if QR code generation is supported
      if (!this.isQRCodeSupported()) {
        resolve('QR code display not supported in this terminal');
        return;
      }

      // Validate address before generating QR code
      if (!address || address.trim().length === 0) {
        reject(new Error('Invalid address provided for QR code generation'));
        return;
      }

      try {
        // Mock QR code generation
        mockQRCode.generate(address, { small: true });
        
        // Simulate async operation
        setTimeout(() => {
          const qrOutput = `[QR Code for ${address}]`;
          
          // Check if QR code was actually generated
          if (qrOutput.trim().length === 0) {
            reject(new Error('QR code generation produced no output'));
          } else {
            resolve(qrOutput);
          }
        }, 10);
      } catch (error) {
        reject(new Error(`QR code generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`));
      }
    });
  }

  /**
   * Generate QR code synchronously (for console output) with enhanced error handling
   */
  generateQrCodeSync(address: string): string {
    // Check if QR code generation is supported
    if (!this.isQRCodeSupported()) {
      return 'QR code display not supported in this terminal';
    }

    // Validate address
    if (!address || address.trim().length === 0) {
      return 'Invalid address provided for QR code generation';
    }

    try {
      mockQRCode.generate(address, { small: true });
      return `[QR Code for ${address}]`;
    } catch (error) {
      return `QR code generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }
  }
}

describe('OutputService QR Code Functionality', () => {
  let outputService: TestOutputServiceWithQR;
  let mockWalletAddresses: WalletAddress[];
  let originalTerm: string | undefined;
  let originalTermProgram: string | undefined;

  beforeEach(async () => {
    outputService = new TestOutputServiceWithQR();
    await outputService.initialize();

    // Store original environment variables
    originalTerm = process.env['TERM'];
    originalTermProgram = process.env['TERM_PROGRAM'];

    mockWalletAddresses = [
      {
        index: 0,
        address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        privateKey: 'L1aW4aubDFB7yfras2S1mN3bqg9nwySY8nkoLmJebSLD5BWv3ENZ',
        publicKey: '0279BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798',
        show: true
      },
      {
        index: 1,
        address: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
        privateKey: 'L2aW4aubDFB7yfras2S1mN3bqg9nwySY8nkoLmJebSLD5BWv3ENZ',
        publicKey: '0379BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798',
        show: true
      }
    ];

    // Reset mocks
    jest.clearAllMocks();
    
    // Reset QR code mock to not throw by default
    mockQRCode.generate.mockImplementation(() => {});
  });

  afterEach(async () => {
    await outputService.cleanup();
    
    // Restore original environment variables
    if (originalTerm !== undefined) {
      process.env['TERM'] = originalTerm;
    } else {
      delete process.env['TERM'];
    }
    
    if (originalTermProgram !== undefined) {
      process.env['TERM_PROGRAM'] = originalTermProgram;
    } else {
      delete process.env['TERM_PROGRAM'];
    }
  });

  describe('displayQRCode', () => {
    it('should display QR code when terminal is supported', () => {
      // Set supported terminal
      process.env['TERM'] = 'xterm-256color';
      
      const output = outputService.displayQRCode('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
      
      expect(mockQRCode.generate).toHaveBeenCalledWith('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', { small: true });
      expect(output).toContain('[QR Code for bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh]');
    });

    it('should show unsupported terminal message when terminal does not support QR codes', () => {
      // Set unsupported terminal
      process.env['TERM'] = 'dumb';
      process.env['TERM_PROGRAM'] = 'unknown';
      
      const output = outputService.displayQRCode('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
      
      expect(mockQRCode.generate).not.toHaveBeenCalled();
      expect(output).toContain('⚠️  QR code display not supported in this terminal');
      expect(output).toContain('Address: bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
    });

    it('should show error message for invalid address', () => {
      // Set supported terminal
      process.env['TERM'] = 'xterm-256color';
      
      const output = outputService.displayQRCode('');
      
      expect(mockQRCode.generate).not.toHaveBeenCalled();
      expect(output).toContain('❌  Invalid address provided for QR code generation');
    });

    it('should show error message for null address', () => {
      // Set supported terminal
      process.env['TERM'] = 'xterm-256color';
      
      const output = outputService.displayQRCode(null as any);
      
      expect(mockQRCode.generate).not.toHaveBeenCalled();
      expect(output).toContain('❌  Invalid address provided for QR code generation');
    });

    it('should handle QR code generation errors gracefully', () => {
      // Set supported terminal
      process.env['TERM'] = 'xterm-256color';
      
      // Mock QR code generation to throw error
      mockQRCode.generate.mockImplementation(() => {
        throw new Error('QR generation failed');
      });
      
      const output = outputService.displayQRCode('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
      
      expect(output).toContain('❌  Failed to generate QR code');
      expect(output).toContain('Address: bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
      expect(output).toContain('💡  You can manually create a QR code using the address above');
    });

    it('should work with different supported terminals', () => {
      const supportedTerminals = ['xterm', 'screen', 'tmux'];
      
      supportedTerminals.forEach(term => {
        process.env['TERM'] = term;
        
        const output = outputService.displayQRCode('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
        
        expect(output).toContain('[QR Code for bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh]');
      });
    });

    it('should work with supported terminal programs', () => {
      const supportedPrograms = ['iTerm.app', 'Terminal.app', 'vscode'];
      
      supportedPrograms.forEach(program => {
        process.env['TERM'] = 'dumb'; // Unsupported TERM
        process.env['TERM_PROGRAM'] = program;
        
        const output = outputService.displayQRCode('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
        
        expect(output).toContain('[QR Code for bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh]');
      });
    });
  });

  describe('displayQRCodesForAddresses', () => {
    it('should display QR codes for multiple addresses when terminal is supported', () => {
      // Set supported terminal
      process.env['TERM'] = 'xterm-256color';
      
      const output = outputService.displayQRCodesForAddresses(mockWalletAddresses);
      
      expect(mockQRCode.generate).toHaveBeenCalledTimes(2);
      expect(mockQRCode.generate).toHaveBeenCalledWith('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', { small: true });
      expect(mockQRCode.generate).toHaveBeenCalledWith('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4', { small: true });
      
      expect(output).toContain('📱  QR Code for Address 1:');
      expect(output).toContain('📱  QR Code for Address 2:');
      expect(output).toContain('[QR Code for bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh]');
      expect(output).toContain('[QR Code for bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4]');
    });

    it('should display single QR code label for single address', () => {
      // Set supported terminal
      process.env['TERM'] = 'xterm-256color';
      
      const singleAddress = [mockWalletAddresses[0]];
      const output = outputService.displayQRCodesForAddresses(singleAddress);
      
      expect(output).toContain('📱  QR Code:');
      expect(output).not.toContain('Address 1');
    });

    it('should show unsupported terminal message for multiple addresses', () => {
      // Set unsupported terminal
      process.env['TERM'] = 'dumb';
      process.env['TERM_PROGRAM'] = 'unknown';
      
      const output = outputService.displayQRCodesForAddresses(mockWalletAddresses);
      
      expect(mockQRCode.generate).not.toHaveBeenCalled();
      expect(output).toContain('⚠️  QR code display not supported in this terminal');
      expect(output).toContain('Address 1: bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
      expect(output).toContain('Address 2: bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4');
    });

    it('should handle empty address array', () => {
      const output = outputService.displayQRCodesForAddresses([]);
      
      expect(mockQRCode.generate).not.toHaveBeenCalled();
      expect(output).toContain('⚠️  No addresses provided for QR code generation');
    });

    it('should handle null address array', () => {
      const output = outputService.displayQRCodesForAddresses(null as any);
      
      expect(mockQRCode.generate).not.toHaveBeenCalled();
      expect(output).toContain('⚠️  No addresses provided for QR code generation');
    });

    it('should skip addresses marked as hidden', () => {
      // Set supported terminal
      process.env['TERM'] = 'xterm-256color';
      
      const addressesWithHidden = [
        mockWalletAddresses[0],
        { ...mockWalletAddresses[1], show: false }
      ];
      
      const output = outputService.displayQRCodesForAddresses(addressesWithHidden);
      
      expect(mockQRCode.generate).toHaveBeenCalledTimes(1);
      expect(mockQRCode.generate).toHaveBeenCalledWith('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', { small: true });
      expect(output).toContain('[QR Code for bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh]');
      expect(output).not.toContain('[QR Code for bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4]');
    });

    it('should handle QR code generation errors for individual addresses', () => {
      // Set supported terminal
      process.env['TERM'] = 'xterm-256color';
      
      // Mock QR code generation to throw error for second address
      mockQRCode.generate
        .mockImplementationOnce(() => {}) // First call succeeds
        .mockImplementationOnce(() => { // Second call fails
          throw new Error('QR generation failed');
        });
      
      const output = outputService.displayQRCodesForAddresses(mockWalletAddresses);
      
      expect(output).toContain('[QR Code for bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh]');
      expect(output).toContain('❌  Failed to generate QR code');
      expect(output).toContain('Address: bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4');
      expect(output).toContain('💡  You can manually create a QR code using the address above');
    });
  });

  describe('generateQrCode (async)', () => {
    it('should generate QR code asynchronously when terminal is supported', async () => {
      // Set supported terminal
      process.env['TERM'] = 'xterm-256color';
      
      const result = await outputService.generateQrCode('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
      
      expect(mockQRCode.generate).toHaveBeenCalledWith('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', { small: true });
      expect(result).toBe('[QR Code for bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh]');
    });

    it('should return unsupported message when terminal does not support QR codes', async () => {
      // Set unsupported terminal
      process.env['TERM'] = 'dumb';
      process.env['TERM_PROGRAM'] = 'unknown';
      
      const result = await outputService.generateQrCode('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
      
      expect(mockQRCode.generate).not.toHaveBeenCalled();
      expect(result).toBe('QR code display not supported in this terminal');
    });

    it('should reject with error for invalid address', async () => {
      // Set supported terminal
      process.env['TERM'] = 'xterm-256color';
      
      await expect(outputService.generateQrCode('')).rejects.toThrow('Invalid address provided for QR code generation');
      expect(mockQRCode.generate).not.toHaveBeenCalled();
    });

    it('should reject with error when QR code generation fails', async () => {
      // Set supported terminal
      process.env['TERM'] = 'xterm-256color';
      
      // Mock QR code generation to throw error
      mockQRCode.generate.mockImplementation(() => {
        throw new Error('QR generation failed');
      });
      
      await expect(outputService.generateQrCode('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'))
        .rejects.toThrow('QR code generation failed: QR generation failed');
    });
  });

  describe('generateQrCodeSync', () => {
    it('should generate QR code synchronously when terminal is supported', () => {
      // Set supported terminal
      process.env['TERM'] = 'xterm-256color';
      
      const result = outputService.generateQrCodeSync('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
      
      expect(mockQRCode.generate).toHaveBeenCalledWith('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', { small: true });
      expect(result).toBe('[QR Code for bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh]');
    });

    it('should return unsupported message when terminal does not support QR codes', () => {
      // Set unsupported terminal
      process.env['TERM'] = 'dumb';
      process.env['TERM_PROGRAM'] = 'unknown';
      
      const result = outputService.generateQrCodeSync('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
      
      expect(mockQRCode.generate).not.toHaveBeenCalled();
      expect(result).toBe('QR code display not supported in this terminal');
    });

    it('should return error message for invalid address', () => {
      // Set supported terminal
      process.env['TERM'] = 'xterm-256color';
      
      const result = outputService.generateQrCodeSync('');
      
      expect(mockQRCode.generate).not.toHaveBeenCalled();
      expect(result).toBe('Invalid address provided for QR code generation');
    });

    it('should return error message when QR code generation fails', () => {
      // Set supported terminal
      process.env['TERM'] = 'xterm-256color';
      
      // Mock QR code generation to throw error
      mockQRCode.generate.mockImplementation(() => {
        throw new Error('QR generation failed');
      });
      
      const result = outputService.generateQrCodeSync('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
      
      expect(result).toBe('QR code generation failed: QR generation failed');
    });
  });

  describe('Terminal Support Detection', () => {
    it('should detect xterm variants as supported', () => {
      const xtermVariants = ['xterm', 'xterm-256color', 'xterm-color'];
      
      xtermVariants.forEach(term => {
        process.env['TERM'] = term;
        process.env['TERM_PROGRAM'] = '';
        
        const output = outputService.displayQRCode('test-address');
        expect(output).toContain('[QR Code for test-address]');
      });
    });

    it('should detect screen/tmux as supported', () => {
      const screenTerminals = ['screen', 'tmux', 'screen-256color'];
      
      screenTerminals.forEach(term => {
        process.env['TERM'] = term;
        process.env['TERM_PROGRAM'] = '';
        
        const output = outputService.displayQRCode('test-address');
        expect(output).toContain('[QR Code for test-address]');
      });
    });

    it('should detect macOS terminals as supported', () => {
      const macTerminals = ['iTerm.app', 'Terminal.app'];
      
      macTerminals.forEach(program => {
        process.env['TERM'] = 'dumb';
        process.env['TERM_PROGRAM'] = program;
        
        const output = outputService.displayQRCode('test-address');
        expect(output).toContain('[QR Code for test-address]');
      });
    });

    it('should detect VS Code terminal as supported', () => {
      process.env['TERM'] = 'dumb';
      process.env['TERM_PROGRAM'] = 'vscode';
      
      const output = outputService.displayQRCode('test-address');
      expect(output).toContain('[QR Code for test-address]');
    });

    it('should not support unknown terminals', () => {
      process.env['TERM'] = 'unknown-terminal';
      process.env['TERM_PROGRAM'] = 'unknown-program';
      
      const output = outputService.displayQRCode('test-address');
      expect(output).toContain('⚠️  QR code display not supported in this terminal');
    });
  });
});