#!/bin/bash

# API Test Suite for Avalanche DEX Router (Cloudflare Workers)
# Run with: ./test/api-test.sh
# Make sure the worker is running: cd packages/api-worker && npm run dev

set -e

API_URL="http://localhost:8787"
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test tokens (Avalanche mainnet)
AVAX="0xb31f66aa3c1e785363f0875a1b74e27b85fd66c7"
USDC="0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e"
USDT="0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7"

echo "=========================================="
echo "Avalanche DEX Router - API Test Suite"
echo "=========================================="
echo ""

# Check if API is running
echo "Checking API health..."
if ! curl -s "${API_URL}/health" > /dev/null; then
    echo -e "${RED}❌ API is not running on ${API_URL}${NC}"
    echo "Start the worker with: cd packages/api-worker && npm run dev"
    exit 1
fi
echo -e "${GREEN}✓ API is running${NC}"
echo ""

# Test 1: Health endpoint
echo "Test 1: Health Check"
response=$(curl -s "${API_URL}/health")
if echo "$response" | grep -q '"status":"ok"'; then
    echo -e "${GREEN}✓ Health check passed${NC}"
else
    echo -e "${RED}✗ Health check failed${NC}"
    echo "$response"
fi
echo ""

# Test 2: Root endpoint
echo "Test 2: API Info"
response=$(curl -s "${API_URL}/")
if echo "$response" | grep -q '"name":"Avalanche DEX Router API"'; then
    echo -e "${GREEN}✓ API info returned${NC}"
else
    echo -e "${RED}✗ API info failed${NC}"
    echo "$response"
fi
echo ""

# Test 3: List DEXes
echo "Test 3: List Supported DEXes"
response=$(curl -s "${API_URL}/dexes")
if echo "$response" | grep -q '"name":"TraderJoeV1"'; then
    echo -e "${GREEN}✓ DEX list returned${NC}"
    echo "$response" | grep -o '"name":"[^"]*"' | head -2
else
    echo -e "${RED}✗ DEX list failed${NC}"
    echo "$response"
fi
echo ""

# Test 4: List tokens
echo "Test 4: List Supported Tokens"
response=$(curl -s "${API_URL}/tokens")
if echo "$response" | grep -q '"symbol":"AVAX"'; then
    count=$(echo "$response" | grep -o '"symbol"' | wc -l | tr -d ' ')
    echo -e "${GREEN}✓ Token list returned (${count} tokens)${NC}"
else
    echo -e "${RED}✗ Token list failed${NC}"
    echo "$response"
fi
echo ""

# Test 5: Basic quote (TraderJoeV1)
echo "Test 5: Basic Quote (TraderJoeV1)"
echo "Requesting quote for 1 AVAX -> USDC..."
response=$(curl -s "${API_URL}/quote?dex=TraderJoeV1&tokenIn=AVAX&tokenOut=USDC&amountIn=1.0")
if echo "$response" | grep -q '"amountOut":"'; then
    amount_out=$(echo "$response" | grep -o '"amountOut":"[^"]*"' | cut -d'"' -f4)
    echo -e "${GREEN}✓ Quote received: ${amount_out} USDC${NC}"
else
    echo -e "${RED}✗ Quote failed${NC}"
    echo "$response"
fi
echo ""

# Test 6: Best route
echo "Test 6: Best Route (across all DEXes)"
echo "Finding best route for 1 AVAX -> USDC..."
response=$(curl -s "${API_URL}/quote/best?tokenIn=AVAX&tokenOut=USDC&amountIn=1.0")
if echo "$response" | grep -q '"bestDex":"'; then
    best_dex=$(echo "$response" | grep -o '"bestDex":"[^"]*"' | cut -d'"' -f4)
    amount_out=$(echo "$response" | grep -o '"amountOut":"[^"]*"' | head -1 | cut -d'"' -f4)
    echo -e "${GREEN}✓ Best route: ${best_dex}${NC}"
    echo -e "${GREEN}  Amount out: ${amount_out}${NC}"
else
    echo -e "${RED}✗ Best route failed${NC}"
    echo "$response"
fi
echo ""

# Test 7: Compare routes
echo "Test 7: Compare All Routes"
response=$(curl -s "${API_URL}/quote/compare?tokenIn=AVAX&tokenOut=USDC&amountIn=1.0")
if echo "$response" | grep -q '"spread":'; then
    spread=$(echo "$response" | grep -o '"spread":[0-9.]*' | cut -d':' -f2)
    echo -e "${GREEN}✓ Route comparison completed${NC}"
    echo -e "${GREEN}  Price spread: ${spread}%${NC}"
else
    echo -e "${RED}✗ Compare failed${NC}"
    echo "$response"
fi
echo ""

# Test 8: Swap prepare
echo "Test 8: Swap Preparation"
response=$(curl -s -X POST "${API_URL}/swap/prepare" \
  -H "Content-Type: application/json" \
  -d "{\"tokenIn\":\"AVAX\",\"tokenOut\":\"USDC\",\"amountIn\":\"1.0\",\"slippagePercent\":0.5,\"recipient\":\"0xB615Cd848630BaCdBb9051f975b8e1450CF58E0B\"}")
if echo "$response" | grep -q '"data":"0x[a-f0-9]'; then
    data_prefix=$(echo "$response" | grep -o '"data":"0x[a-f0-9]\{8\}' | cut -d'"' -f4)
    echo -e "${GREEN}✓ Swap preparation returned valid calldata${NC}"
    echo -e "${GREEN}  Data prefix: ${data_prefix}${NC}"
else
    echo -e "${RED}✗ Swap preparation failed${NC}"
    echo "$response"
fi
echo ""

# Test 9: Error handling - missing parameters
echo "Test 9: Error Handling (missing parameters)"
response=$(curl -s "${API_URL}/quote")
if echo "$response" | grep -q '"error"'; then
    echo -e "${GREEN}✓ Error handling works correctly${NC}"
else
    echo -e "${RED}✗ Error handling failed${NC}"
    echo "$response"
fi
echo ""

# Test 10: Performance check
echo "Test 10: Performance Check"
echo "Testing response time for best route..."
start_time=$(date +%s%N)
response=$(curl -s "${API_URL}/quote/best?tokenIn=AVAX&tokenOut=USDC&amountIn=1.0")
end_time=$(date +%s%N)
duration=$(( (end_time - start_time) / 1000000 )) # Convert to milliseconds

if [ "$duration" -lt 5000 ]; then
    echo -e "${GREEN}✓ Response time: ${duration}ms (under 5s limit)${NC}"
else
    echo -e "${YELLOW}⚠ Response time: ${duration}ms (over 5s limit)${NC}"
fi
echo ""

echo "=========================================="
echo "Test Suite Complete"
echo "=========================================="
echo ""
echo "Summary:"
echo "  - Run tests against: ${API_URL}"
echo "  - Network: Avalanche Mainnet"
echo ""
