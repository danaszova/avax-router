# Test Directory

Test scripts for the Avalanche DEX Router project.

## Structure

```
test/
├── scripts/          # Core test scripts
│   ├── test-all-dexes.js      # Test all DEXes + DexRouter contract
│   ├── test-real-quotes.js    # Test quotes from TJ V1, V2, V3 pools
│   ├── test-swap.js           # Test swap readiness on contract
│   ├── test-contract-direct.js # Direct contract interaction
│   ├── check-fees.js          # Fee checking utility
│   └── sdk-swap-example.js    # SDK-only swap example
├── api/              # API tests
│   ├── query_dexes.ts         # Query DEX utilities
│   └── test_new_quotes.ts     # New quote system tests
├── api-test.sh       # API endpoint tests
└── e2e-swap-test.sh  # End-to-end swap tests
```

## Running Tests

### Contract Unit Tests

```bash
cd packages/contracts
npm test
```

### Test all DEXes

```bash
cd test/scripts
node test-all-dexes.js
```

### Test quotes

```bash
cd test/scripts
node test-real-quotes.js
```

### Test swap readiness

```bash
cd test/scripts
node test-swap.js
```

### Test contract directly

```bash
cd test/scripts
node test-contract-direct.js
```

### Check fees

```bash
cd test/scripts
node check-fees.js
```

### SDK Example

```bash
cd examples/sdk-vanilla
npm install
npm run quote
```

### API tests

```bash
# Start the worker first
cd packages/api-worker
npm run dev

# In another terminal:
./test/api-test.sh
```

### Shell tests

```bash
./test/e2e-swap-test.sh
```
