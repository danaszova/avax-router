# SDK Vanilla Example

A minimal, standalone example showing how to use `@danaszova/avax-router-sdk` without React or the widget.

## Install

```bash
cd examples/sdk-vanilla
npm install
```

## Get a Quote

```bash
npm run quote
```

## Execute a Swap

> ⚠️ **Warning:** This will spend real AVAX. Use a test wallet with a small amount.

```bash
npm run swap -- <YOUR_PRIVATE_KEY>
```

## How It Works

1. **Create an `AvaxRouter` instance** — configures API endpoint and optional partner fee sharing.
2. **Call `getBestQuote()`** — fetches the best route across DEXes.
3. **Call `prepareSwap()`** — returns unsigned transaction data (`to`, `data`, `value`, `gasLimit`).
4. **Sign and send** — use any ethers.js / viem signer to broadcast the transaction.
