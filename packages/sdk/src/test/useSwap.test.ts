import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useSwap } from '../react/hooks/useSwap';

const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('useSwap', () => {
  const mockSigner = {
    sendTransaction: vi.fn(),
  };

  beforeEach(() => {
    mockFetch.mockReset();
    mockSigner.sendTransaction.mockReset();
  });

  it('should execute swap and return txHash', async () => {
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

    mockSigner.sendTransaction.mockResolvedValueOnce({
      wait: async () => ({ hash: '0xTxHash' }),
    });

    const { result } = renderHook(() => useSwap({ config: { apiUrl: 'https://test.api' } }));

    let swapResult: any;
    await act(async () => {
      swapResult = await result.current.swap(
        { tokenIn: 'AVAX', tokenOut: 'USDC', amountIn: '1.0' },
        mockSigner
      );
    });

    expect(swapResult!.txHash).toBe('0xTxHash');
    expect(result.current.txHash).toBe('0xTxHash');
    expect(result.current.error).toBeNull();

    expect(mockSigner.sendTransaction).toHaveBeenCalledWith({
      to: '0xRouter',
      data: '0x1234',
      value: '0',
    });
  });

  it('should set error on swap failure', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        to: '0xRouter',
        data: '0x1234',
        value: '0',
        quote: { amountOut: '100', minAmountOut: '99', bestDex: 'TraderJoeV1', route: ['a', 'b'] },
      }),
    } as Response);

    mockSigner.sendTransaction.mockRejectedValueOnce(new Error('User rejected'));

    const { result } = renderHook(() => useSwap({ config: { apiUrl: 'https://test.api' } }));

    await act(async () => {
      try {
        await result.current.swap({ tokenIn: 'AVAX', tokenOut: 'USDC', amountIn: '1.0' }, mockSigner);
      } catch {
        // expected
      }
    });

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error!.message).toBe('User rejected');
    expect(result.current.loading).toBe(false);
  });

  it('should reset state', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        to: '0xRouter',
        data: '0x1234',
        value: '0',
        quote: { amountOut: '100', minAmountOut: '99', bestDex: 'TraderJoeV1', route: ['a', 'b'] },
      }),
    } as Response);

    mockSigner.sendTransaction.mockResolvedValueOnce({
      wait: async () => ({ hash: '0xTxHash' }),
    });

    const { result } = renderHook(() => useSwap({ config: { apiUrl: 'https://test.api' } }));

    await act(async () => {
      await result.current.swap({ tokenIn: 'AVAX', tokenOut: 'USDC', amountIn: '1.0' }, mockSigner);
    });

    expect(result.current.txHash).toBe('0xTxHash');

    act(() => {
      result.current.reset();
    });

    expect(result.current.txHash).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
  });
});
