import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AvaxRouter } from '../client';

describe('AvaxRouter', () => {
  const mockFetch = vi.fn();
  global.fetch = mockFetch;

  beforeEach(() => {
    mockFetch.mockReset();
  });

  describe('constructor', () => {
    it('should use default mainnet API endpoint', () => {
      const router = new AvaxRouter();
      expect(router).toBeDefined();
    });

    it('should throw if partner fee exceeds 50 bps', () => {
      expect(() => new AvaxRouter({ partnerFeeBps: 51 })).toThrow('Partner fee cannot exceed 50 basis points');
    });
  });

  describe('getBestQuote', () => {
    it('should call /quote/best and parse BigInt fields', async () => {
      const router = new AvaxRouter({ apiUrl: 'https://test.api' });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          bestDex: 'TraderJoeV1',
          tokenIn: 'AVAX',
          tokenOut: 'USDC',
          amountIn: '1000000000000000000',
          amountOut: '905794',
          amountOutFormatted: '0.905794',
          bestDexName: 'TraderJoeV1',
          allQuotes: [{ dex: 'TraderJoeV1', amountOut: '905794' }],
          estimatedGas: '120000',
          protocolFeeBps: 5,
        }),
      } as Response);

      const result = await router.getBestQuote({ tokenIn: 'AVAX', tokenOut: 'USDC', amountIn: '1.0' });

      expect(mockFetch).toHaveBeenCalledWith(
        'https://test.api/quote/best?tokenIn=AVAX&tokenOut=USDC&amountIn=1.0'
      );
      expect(result.amountIn).toBe(1000000000000000000n);
      expect(result.amountOut).toBe(905794n);
      expect(result.estimatedGas).toBe(120000n);
      expect(result.allQuotes[0].amountOut).toBe(905794n);
    });

    it('should append partnerId to query params', async () => {
      const router = new AvaxRouter({ apiUrl: 'https://test.api', partnerId: 'test-partner' });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          bestDex: 'TraderJoeV1',
          tokenIn: 'AVAX',
          tokenOut: 'USDC',
          amountIn: '1',
          amountOut: '100',
          amountOutFormatted: '100',
          allQuotes: [],
          protocolFeeBps: 5,
        }),
      } as Response);

      await router.getBestQuote({ tokenIn: 'AVAX', tokenOut: 'USDC', amountIn: '1' });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('partnerId=test-partner')
      );
    });

    it('should throw on API error', async () => {
      const router = new AvaxRouter({ apiUrl: 'https://test.api' });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Internal error' }),
      } as Response);

      await expect(router.getBestQuote({ tokenIn: 'AVAX', tokenOut: 'USDC', amountIn: '1' })).rejects.toThrow('Internal error');
    });
  });

  describe('prepareSwap', () => {
    it('should call /swap/prepare and return tx data', async () => {
      const router = new AvaxRouter({ apiUrl: 'https://test.api' });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          to: '0xRouter',
          data: '0x1234',
          value: '0',
          gasLimit: '120000',
          quote: { amountOut: '100', minAmountOut: '99', bestDex: 'TraderJoeV1', route: ['a', 'b'] },
        }),
      } as Response);

      const result = await router.prepareSwap({
        tokenIn: 'AVAX',
        tokenOut: 'USDC',
        amountIn: '1.0',
        recipient: '0xUser',
      });

      expect(mockFetch).toHaveBeenCalledWith(
        'https://test.api/swap/prepare',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: expect.stringContaining('"tokenIn":"AVAX"'),
        })
      );
      expect(result.to).toBe('0xRouter');
      expect(result.data).toBe('0x1234');
    });

    it('should include partner config when set', async () => {
      const router = new AvaxRouter({
        apiUrl: 'https://test.api',
        partnerId: 'partner-1',
        partnerFeeBps: 25,
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          to: '0xRouter',
          data: '0x',
          value: '0',
          quote: { amountOut: '100', minAmountOut: '99', bestDex: 'TraderJoeV1', route: ['a', 'b'] },
        }),
      } as Response);

      await router.prepareSwap({
        tokenIn: 'AVAX',
        tokenOut: 'USDC',
        amountIn: '1.0',
      });

      const bodyArg = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(bodyArg.partnerId).toBe('partner-1');
      expect(bodyArg.partnerFeeBps).toBe(25);
    });
  });

  describe('getSupportedTokens', () => {
    it('should return tokens from API', async () => {
      const router = new AvaxRouter({ apiUrl: 'https://test.api' });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => [
          { address: '0xA', symbol: 'AVAX', name: 'Avalanche', decimals: 18 },
        ],
      } as Response);

      const tokens = await router.getSupportedTokens();
      expect(tokens).toHaveLength(1);
      expect(tokens[0].symbol).toBe('AVAX');
    });
  });
});
