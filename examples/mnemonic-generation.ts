#!/usr/bin/env node

/**
 * Example: Chain-specific mnemonic generation
 * 
 * This example demonstrates how to generate mnemonics for different blockchain networks
 * using the cryptowallet-cli SDK.
 */

import { CryptoWalletSDK } from '../src/sdk/CryptoWalletSDK.js';
import type { SDKMnemonicOptions } from '../src/types/sdk.js';

interface ChainExample {
  id: string;
  name: string;
  length: 12 | 15 | 18 | 21 | 24;
}

interface ChainTypeGroup {
  chains: string[];
  type: string;
}

async function demonstrateMnemonicGeneration(): Promise<void> {
  console.log('🔐 Cryptowallet CLI - Mnemonic Generation Demo\n');

  // Initialize the SDK
  const sdk = new CryptoWalletSDK();
  const initResult = await sdk.initialize();
  
  if (!initResult.success) {
    console.error('❌ Failed to initialize SDK:', initResult.error);
    return;
  }

  console.log(`✅ SDK initialized successfully (${initResult.chainsLoaded} chains loaded)\n`);

  // Define chains to demonstrate
  const chainExamples: ChainExample[] = [
    { id: 'BTC', name: 'Bitcoin', length: 12 },
    { id: 'ETH', name: 'Ethereum', length: 12 },
    { id: 'SOL', name: 'Solana', length: 12 },
    { id: 'TON', name: 'The Open Network', length: 24 },
    { id: 'XLM', name: 'Stellar', length: 12 },
    { id: 'XRP', name: 'Ripple', length: 15 },
    { id: 'ADA', name: 'Cardano', length: 24 },
    { id: 'XTZ', name: 'Tezos', length: 12 },
    { id: 'SUI', name: 'Sui', length: 12 },
  ];

  console.log('📝 Generating chain-specific mnemonics:\n');

  for (const chain of chainExamples) {
    try {
      // Generate mnemonic for the chain
      const mnemonicOptions: SDKMnemonicOptions & { chain: string } = {
        chain: chain.id,
        length: chain.length
      };

      const result = await sdk.generateChainMnemonic(mnemonicOptions);

      // Get mnemonic capabilities
      const capabilities = await sdk.getMnemonicCapabilities(chain.id);

      console.log(`🔗 ${chain.name} (${chain.id})`);
      console.log(`   Type: ${result.type}`);
      console.log(`   BIP39 Compatible: ${result.isBip39Compatible ? '✅' : '❌'}`);
      console.log(`   Word Count: ${result.metadata?.wordCount || 'N/A'}`);
      console.log(`   Supported Lengths: ${capabilities.supportedLengths.join(', ')}`);
      console.log(`   Mnemonic: ${result.mnemonic}`);
      
      // Validate the generated mnemonic
      const validation = await sdk.validateMnemonic(result.mnemonic, { chain: chain.id });
      console.log(`   Validation: ${validation.data ? '✅ Valid' : '❌ Invalid'}`);
      console.log('');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`❌ Error generating mnemonic for ${chain.name}:`, errorMessage);
      console.log('');
    }
  }

  // Demonstrate mnemonic validation
  console.log('🔍 Mnemonic Validation Examples:\n');

  // Generate a test mnemonic
  const testMnemonicOptions: SDKMnemonicOptions = { length: 12 };
  const testMnemonic = await sdk.generateMnemonic(testMnemonicOptions);
  console.log(`Test mnemonic: ${testMnemonic}`);

  // Validate against different chains
  const validationChains: string[] = ['BTC', 'ETH', 'SOL', 'TON'];
  
  for (const chainId of validationChains) {
    try {
      const validation = await sdk.validateMnemonic(testMnemonic, { chain: chainId });
      console.log(`   ${chainId}: ${validation.data ? '✅ Valid' : '❌ Invalid'}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.log(`   ${chainId}: ❌ Error - ${errorMessage}`);
    }
  }

  console.log('\n🎯 Chain-Specific Features:\n');

  // Show supported lengths for each chain type
  const chainTypes: ChainTypeGroup[] = [
    { chains: ['BTC', 'ETH', 'SOL', 'ADA'], type: 'BIP39 Standard' },
    { chains: ['TON'], type: 'TON-Specific' },
    { chains: ['XLM'], type: 'Stellar-Specific' },
    { chains: ['XRP'], type: 'Ripple-Specific' },
    { chains: ['XTZ'], type: 'Tezos-Specific' },
    { chains: ['SUI'], type: 'Sui-Specific' },
  ];

  for (const group of chainTypes) {
    console.log(`📋 ${group.type}:`);
    
    for (const chainId of group.chains) {
      try {
        const capabilities = await sdk.getMnemonicCapabilities(chainId);
        console.log(`   ${chainId}: ${capabilities.supportedLengths.join(', ')} words (${capabilities.mnemonicType})`);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.log(`   ${chainId}: Error - ${errorMessage}`);
      }
    }
    console.log('');
  }

  // Cleanup
  await sdk.shutdown();
  console.log('✨ Demo completed successfully!');
}

// Run the demonstration
demonstrateMnemonicGeneration().catch((error: unknown) => {
  const errorMessage = error instanceof Error ? error.message : String(error);
  console.error('❌ Demo failed:', errorMessage);
  process.exit(1);
});