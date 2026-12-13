#!/usr/bin/env node

/**
 * Example: Bitcoin Wallet Generation
 * 
 * This example demonstrates how to generate Bitcoin wallets using different formats
 * (Legacy, SegWit, Bech32, Taproot) with the cryptowallet-cli SDK.
 */

import { CryptoWalletSDK } from '../src/sdk/CryptoWalletSDK.js';
import type { SDKWalletOptions } from '../src/types/sdk.js';

interface BitcoinFormat {
  name: string;
  format: string;
  description: string;
  prefix: string;
  use_case: string;
}

async function demonstrateBitcoinWalletGeneration(): Promise<void> {
  console.log('₿ Bitcoin Wallet Generation Demo\n');

  // Initialize the SDK
  const sdk = new CryptoWalletSDK();
  const initResult = await sdk.initialize();
  
  if (!initResult.success) {
    console.error('❌ Failed to initialize SDK:', initResult.error);
    return;
  }

  console.log(`✅ SDK initialized successfully (${initResult.chainsLoaded} chains loaded)\n`);

  // Get Bitcoin chain information
  const btcInfo = await sdk.getChainInfo('BTC');
  const availableFormats = await sdk.getAvailableFormats('BTC');
  
  console.log('📋 Bitcoin Chain Information:');
  console.log(`   Name: ${btcInfo.title}`);
  console.log(`   Default Format: ${btcInfo.defaultFormat}`);
  console.log(`   Available Formats: ${availableFormats.join(', ')}\n`);

  // Generate a mnemonic for Bitcoin wallets
  console.log('🔐 Generating Bitcoin Mnemonic:\n');
  const mnemonic = await sdk.generateMnemonic({ chain: 'BTC', length: 12 });
  console.log(`Generated mnemonic: ${mnemonic}\n`);

  // Validate the mnemonic
  const validation = await sdk.validateMnemonic(mnemonic, { chain: 'BTC' });
  console.log(`Mnemonic validation: ${validation.data ? '✅ Valid' : '❌ Invalid'}`);
  console.log(`Word count: ${validation.details?.wordCount}\n`);

  // Generate wallets for each Bitcoin format
  console.log('🏦 Generating Bitcoin Wallets for All Formats:\n');

  const formats: BitcoinFormat[] = [
    { 
      name: 'Legacy', 
      format: 'legacy', 
      description: 'Original Bitcoin address format (P2PKH)',
      prefix: '1',
      use_case: 'Maximum compatibility with older services'
    },
    { 
      name: 'SegWit', 
      format: 'segwit', 
      description: 'Pay-to-Script-Hash wrapped SegWit (P2SH-P2WPKH)',
      prefix: '3',
      use_case: 'Lower fees than Legacy, good compatibility'
    },
    { 
      name: 'Bech32', 
      format: 'bech32', 
      description: 'Native SegWit (P2WPKH)',
      prefix: 'bc1q',
      use_case: 'Lowest fees, modern standard'
    },
    { 
      name: 'Taproot', 
      format: 'taproot', 
      description: 'Pay-to-Taproot (P2TR)',
      prefix: 'bc1p',
      use_case: 'Enhanced privacy and smart contract capabilities'
    }
  ];

  for (const formatInfo of formats) {
    try {
      console.log(`🔗 ${formatInfo.name} Format (${formatInfo.format})`);
      console.log(`   Description: ${formatInfo.description}`);
      console.log(`   Prefix: ${formatInfo.prefix}`);
      console.log(`   Use Case: ${formatInfo.use_case}`);

      const walletOptions: SDKWalletOptions = {
        chain: 'BTC',
        format: formatInfo.format,
        mnemonic: mnemonic,
        count: 1
      };

      const result = await sdk.generateWallet(walletOptions);

      if (result.success && result.data) {
        const wallet = result.data.addresses[0];
        console.log(`   Address: ${wallet.address}`);
        console.log(`   Private Key: ${wallet.privateKey}`);
        console.log(`   Public Key: ${wallet.publicKey || 'N/A'}`);
        console.log(`   Index: ${wallet.index}`);
        console.log(`   Generation Time: ${result.metadata?.duration}ms`);
      } else {
        console.log(`   ❌ Error: ${result.error}`);
      }
      console.log('');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`❌ Error generating ${formatInfo.name} wallet:`, errorMessage);
      console.log('');
    }
  }

  // Generate multiple addresses from the same mnemonic
  console.log('🔢 Generating Multiple Bitcoin Addresses (Bech32):\n');
  
  try {
    const multipleOptions: SDKWalletOptions = {
      chain: 'BTC',
      format: 'bech32',
      mnemonic: mnemonic,
      count: 5
    };

    const multipleResult = await sdk.generateWallet(multipleOptions);

    if (multipleResult.success && multipleResult.data) {
      console.log(`Generated ${multipleResult.data.addresses.length} addresses:`);
      multipleResult.data.addresses.forEach((wallet, index) => {
        console.log(`   ${index + 1}. ${wallet.address} (Index: ${wallet.index})`);
      });
      console.log(`   Total generation time: ${multipleResult.metadata?.duration}ms\n`);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('❌ Error generating multiple addresses:', errorMessage);
  }

  // Demonstrate vanity address generation
  console.log('✨ Generating Bitcoin Vanity Address:\n');
  
  try {
    console.log('Generating Legacy address starting with "1BTC"...');
    const vanityOptions: SDKWalletOptions = {
      chain: 'BTC',
      format: 'legacy',
      prefix: '1BTC',
      count: 1
    };

    const vanityResult = await sdk.generateWallet(vanityOptions);

    if (vanityResult.success && vanityResult.data) {
      const vanityWallet = vanityResult.data.addresses[0];
      console.log(`✅ Found vanity address!`);
      console.log(`   Address: ${vanityWallet.address}`);
      console.log(`   Private Key: ${vanityWallet.privateKey}`);
      console.log(`   Mnemonic: ${vanityResult.data.mnemonic || 'N/A'}`);
      console.log(`   Generation Time: ${vanityResult.metadata?.duration}ms`);
      console.log(`   Attempts: ${vanityResult.data.attempts || 'N/A'}`);
    } else {
      console.log(`❌ Error: ${vanityResult.error}`);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('❌ Error generating vanity address:', errorMessage);
  }

  console.log('\n💡 Bitcoin Address Format Comparison:\n');
  
  // Generate the same wallet in all formats for comparison
  const comparisonMnemonic = await sdk.generateMnemonic({ chain: 'BTC', length: 12 });
  console.log(`Using mnemonic: ${comparisonMnemonic}\n`);

  for (const formatInfo of formats) {
    try {
      const comparisonOptions: SDKWalletOptions = {
        chain: 'BTC',
        format: formatInfo.format,
        mnemonic: comparisonMnemonic,
        count: 1
      };

      const result = await sdk.generateWallet(comparisonOptions);

      if (result.success && result.data) {
        const wallet = result.data.addresses[0];
        console.log(`${formatInfo.name.padEnd(8)} | ${wallet.address}`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.log(`${formatInfo.name.padEnd(8)} | Error: ${errorMessage}`);
    }
  }

  // Show Bitcoin capabilities
  console.log('\n🛠️  Bitcoin Generator Capabilities:\n');
  
  try {
    const capabilities = await sdk.getGeneratorCapabilities('BTC');
    console.log(`Supported Features:`);
    console.log(`   Multiple Addresses: ${capabilities.supportsMultipleAddresses ? '✅' : '❌'}`);
    console.log(`   Custom Mnemonic: ${capabilities.supportsMnemonic ? '✅' : '❌'}`);
    console.log(`   Prefix/Suffix Generation: ${capabilities.supportsPrefix || capabilities.supportsSuffix ? '✅' : '❌'}`);
    console.log(`   Multiple Formats: ${capabilities.supportsFormats ? '✅' : '❌'}`);
    
    if (capabilities.supportsFormats && capabilities.availableFormats.length > 0) {
      console.log(`   Available Formats: ${capabilities.availableFormats.join(', ')}`);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.log(`Error getting capabilities: ${errorMessage}`);
  }

  // Cleanup
  await sdk.shutdown();
  console.log('\n✨ Bitcoin wallet generation demo completed successfully!');
  console.log('\n📚 Key Takeaways:');
  console.log('   • Use Bech32 for lowest transaction fees');
  console.log('   • Use Legacy for maximum compatibility');
  console.log('   • Use Taproot for enhanced privacy features');
  console.log('   • All formats can be derived from the same mnemonic');
  console.log('   • Vanity addresses require more computation time');
}

// Run the demonstration
demonstrateBitcoinWalletGeneration().catch((error: unknown) => {
  const errorMessage = error instanceof Error ? error.message : String(error);
  console.error('❌ Demo failed:', errorMessage);
  process.exit(1);
});