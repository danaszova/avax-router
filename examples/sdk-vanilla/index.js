/**
 * SDK Vanilla Example
 *
 * Demonstrates how to use @danaszova/avax-router-sdk programmatically
 * to get quotes and execute swaps on Avalanche — no React widget needed.
 *
 * Usage:
 *   node index.js quote              # Get a best quote
 *   node index.js swap <PRIVATE_KEY> # Execute a swap (requires AVAX for gas)
 */

import { AvaxRouter } from '@danaszova/avax-router-sdk';
import { ethers } from 'ethers';

// ========== CONFIGURATION ==========

// Avalanche mainnet RPC
const RPC_URL = 'https://api.avax.network/ext/bc/C/rpc';

// Swap parameters
const TOKEN_IN = 'AVAX';
const TOKEN_OUT = 'USDC';
const AMOUNT_IN = '0.01'; // Human readable
const SLIPPAGE_PERCENT = 0.5;

// Optional: configure partner fee sharing
// Register your partner ID on-chain via PartnerRegistry first
const router = new AvaxRouter({
  // partnerId: 'your-partner-id',
  // partnerFeeBps: 25, // 0.25%
});

// ========== HELPERS ==========

async function getQuote() {
  console.log(`🔍 Getting best quote for ${AMOUNT_IN} ${TOKEN_IN} → ${TOKEN_OUT}...\n`);

  const quote = await router.getBestQuote({
    tokenIn: TOKEN_IN,
    tokenOut: TOKEN_OUT,
    amountIn: AMOUNT_IN,
  });

  console.log('✅ Best Quote:');
  console.log(`   DEX:        ${quote.bestDex}`);
  console.log(`   Amount Out: ${quote.amountOutFormatted} ${TOKEN_OUT}`);
  console.log(`   Route:      ${quote.route?.join(' → ')}`);
  console.log(`   Gas Est:    ${quote.estimatedGas?.toString()}`);
}

async function executeSwap(privateKey) {
  console.log(`🚀 Preparing swap: ${AMOUNT_IN} ${TOKEN_IN} → ${TOKEN_OUT}\n`);

  // 1. Connect provider & wallet
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const signer = new ethers.Wallet(privateKey, provider);
  const address = await signer.getAddress();

  console.log(`   Wallet: ${address}`);

  // 2. Prepare the unsigned transaction via SDK
  const txData = await router.prepareSwap({
    tokenIn: TOKEN_IN,
    tokenOut: TOKEN_OUT,
    amountIn: AMOUNT_IN,
    slippagePercent: SLIPPAGE_PERCENT,
    recipient: address,
  });

  console.log('\n📦 Prepared Transaction:');
  console.log(`   To:       ${txData.to}`);
  console.log(`   Value:    ${txData.value}`);
  console.log(`   GasLimit: ${txData.gasLimit}`);
  console.log(`   Data:     ${txData.data.slice(0, 50)}...`);

  // 3. Execute the swap
  console.log('\n⏳ Sending transaction...');
  const tx = await signer.sendTransaction({
    to: txData.to,
    data: txData.data,
    value: txData.value,
    gasLimit: txData.gasLimit,
  });

  console.log(`   Tx Hash: ${tx.hash}`);
  console.log('   Waiting for confirmation...');

  const receipt = await tx.wait();
  console.log(`\n✅ Swap confirmed in block ${receipt.blockNumber}`);
  console.log(`   https://subnets.avax.network/c-chain/tx/${receipt.hash}`);
}

// ========== MAIN ==========

const command = process.argv[2];

if (command === 'quote') {
  getQuote().catch((err) => {
    console.error('❌ Quote failed:', err.message);
    process.exit(1);
  });
} else if (command === 'swap') {
  const privateKey = process.argv[3];
  if (!privateKey) {
    console.error('Usage: node index.js swap <PRIVATE_KEY>');
    console.error('⚠️  WARNING: Only use this with a test wallet holding small amounts.');
    process.exit(1);
  }
  executeSwap(privateKey).catch((err) => {
    console.error('❌ Swap failed:', err.message);
    process.exit(1);
  });
} else {
  console.log('Usage:');
  console.log('  node index.js quote              # Get a price quote');
  console.log('  node index.js swap <PRIVATE_KEY> # Execute a swap');
  process.exit(1);
}
