import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useQuote } from '../react/hooks/useQuote';

const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('useQuote', () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it('should fetch quote on mount', async () => {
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

    const { result } = renderHook(() =>
      useQuote({ tokenIn: 'AVAX', tokenOut: 'USDC', amountIn: '1.0', config: { apiUrl: 'https://test.api' } })
    );

    await waitFor(() => expect(result.current.quote?.bestDex).toBe('TraderJoeV1'), { timeout: 2000 });
    expect(result.current.error).toBeNull();
  });

  it('should not fetch when params are incomplete', async () => {
    const { result } = renderHook(() =>
      useQuote({ tokenIn: '', tokenOut: 'USDC', amountIn: '1.0', config: { apiUrl: 'https://test.api' } })
    );

    await new Promise((r) => setTimeout(r, 600));

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.current.quote).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it('should auto-refresh at interval', async () => {
    mockFetch.mockResolvedValue({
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

    renderHook(() =>
      useQuote({
        tokenIn: 'AVAX',
        tokenOut: 'USDC',
        amountIn: '1.0',
        config: { apiUrl: 'https://test.api' },
        refreshInterval: 300,
      })
    );

    // Wait for initial fetch + at least one refresh
    await new Promise((r) => setTimeout(r, 900));
    expect(mockFetch.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});
