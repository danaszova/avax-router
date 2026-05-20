import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useSwapFlow } from '../hooks/useSwapFlow';
import type { Token, Quote } from '../types';

const writeContractAsync = vi.fn();

vi.mock('wagmi', () => ({
  useAccount: () => ({ address: '0xUser' }),
  useWriteContract: () => ({ writeContractAsync }),
}));

const mockToken: Token = { address: '0xB', symbol: 'USDC', name: 'USD Coin', decimals: 6, chainId: 43114 };
const mockQuote: Quote = {
  tokenIn: 'AVAX',
  tokenOut: 'USDC',
  amountIn: '1.0',
  amountOut: '1000000',
  bestDex: 'TraderJoeV1',
  priceImpact: 0.05,
  route: ['0xA', '0xB'],
  estimatedGas: 120000,
  savings: 0,
  allQuotes: [],
};

describe('useSwapFlow', () => {
  beforeEach(() => {
    writeContractAsync.mockReset();
  });

  it('executes a simple ERC20 swap (no wrap/unwrap)', async () => {
    writeContractAsync.mockResolvedValueOnce('0xSwapHash');

    const onSuccess = vi.fn();
    const { result } = renderHook(() => useSwapFlow({ onSwapSuccess: onSuccess }));

    await result.current.executeSwap({
      tokenIn: mockToken,
      tokenOut: { ...mockToken, address: '0xC', symbol: 'USDT' },
      amountIn: '1.0',
      quote: mockQuote,
      customSlippage: 0.5,
      needsApproval: false,
    });

    await waitFor(() => expect(result.current.step.type).toBe('success'));

    expect(result.current.step).toEqual({ type: 'success', hash: '0xSwapHash' });
    expect(onSuccess).toHaveBeenCalledWith({ hash: '0xSwapHash' });
    expect(writeContractAsync).toHaveBeenCalledTimes(1);
  });

  it('wraps AVAX before swap when selling native', async () => {
    writeContractAsync
      .mockResolvedValueOnce('0xWrapHash')
      .mockResolvedValueOnce('0xApproveHash')
      .mockResolvedValueOnce('0xSwapHash');

    const { result } = renderHook(() => useSwapFlow({}));

    await result.current.executeSwap({
      tokenIn: { address: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE', symbol: 'AVAX', name: 'Avalanche', decimals: 18, chainId: 43114, isNative: true },
      tokenOut: mockToken,
      amountIn: '1.0',
      quote: mockQuote,
      customSlippage: 0.5,
      needsApproval: false,
    });

    await waitFor(() => expect(result.current.step.type).toBe('success'));

    expect(writeContractAsync).toHaveBeenCalledTimes(3);
    // First call should be wrap (deposit)
    expect(writeContractAsync.mock.calls[0][0]).toMatchObject({
      functionName: 'deposit',
    });
    // Second call should be approve
    expect(writeContractAsync.mock.calls[1][0]).toMatchObject({
      functionName: 'approve',
    });
    // Third call should be swap
    expect(writeContractAsync.mock.calls[2][0]).toMatchObject({
      functionName: 'swapBestRouteWithPartner',
    });
  });

  it('unwraps AVAX after swap when buying native', async () => {
    writeContractAsync
      .mockResolvedValueOnce('0xApproveHash')
      .mockResolvedValueOnce('0xSwapHash')
      .mockResolvedValueOnce('0xUnwrapHash');

    const { result } = renderHook(() => useSwapFlow({}));

    await result.current.executeSwap({
      tokenIn: mockToken,
      tokenOut: { address: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE', symbol: 'AVAX', name: 'Avalanche', decimals: 18, chainId: 43114, isNative: true },
      amountIn: '1.0',
      quote: mockQuote,
      customSlippage: 0.5,
      needsApproval: true,
    });

    await waitFor(() => expect(result.current.step.type).toBe('success'));

    expect(writeContractAsync).toHaveBeenCalledTimes(3);
    // Last call should be unwrap (withdraw)
    expect(writeContractAsync.mock.calls[2][0]).toMatchObject({
      functionName: 'withdraw',
    });
  });

  it('sets error state on failure', async () => {
    writeContractAsync.mockRejectedValueOnce(new Error('User rejected'));

    const onError = vi.fn();
    const { result } = renderHook(() => useSwapFlow({ onSwapError: onError }));

    await result.current.executeSwap({
      tokenIn: mockToken,
      tokenOut: { ...mockToken, address: '0xC' },
      amountIn: '1.0',
      quote: mockQuote,
      customSlippage: 0.5,
      needsApproval: false,
    });

    await waitFor(() => expect(result.current.step.type).toBe('error'));

    expect(result.current.step).toEqual({ type: 'error', message: 'User rejected' });
    expect(onError).toHaveBeenCalledWith(new Error('User rejected'));
  });

  it('resets step state', async () => {
    writeContractAsync.mockResolvedValueOnce('0xSwapHash');

    const { result } = renderHook(() => useSwapFlow({}));

    await result.current.executeSwap({
      tokenIn: mockToken,
      tokenOut: { ...mockToken, address: '0xC' },
      amountIn: '1.0',
      quote: mockQuote,
      customSlippage: 0.5,
      needsApproval: false,
    });

    await waitFor(() => expect(result.current.step.type).toBe('success'));

    await act(async () => {
      result.current.reset();
    });

    expect(result.current.step.type).toBe('idle');
  });
});
