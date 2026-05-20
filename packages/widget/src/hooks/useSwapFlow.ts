import { useState, useCallback } from 'react';
import { useWriteContract, useAccount } from 'wagmi';
import { Quote, Token } from '../types';
import { WAVAX_ADDRESS, DEX_ROUTER_ADDRESS, DEFAULT_PARTNER_FEE_BPS } from '../utils/constants';
import { WAVAX_ABI, ERC20_ABI, DEX_ROUTER_ABI } from '../utils/abis';

export type SwapStep =
  | { type: 'idle' }
  | { type: 'wrap'; label: string }
  | { type: 'approve'; label: string }
  | { type: 'swap'; label: string }
  | { type: 'unwrap'; label: string }
  | { type: 'success'; hash: string }
  | { type: 'error'; message: string };

interface UseSwapFlowOptions {
  onSwapStart?: (quote: Quote) => void;
  onSwapSuccess?: (receipt: { hash: string }) => void;
  onSwapError?: (error: Error) => void;
}

export function useSwapFlow(options: UseSwapFlowOptions = {}) {
  const { onSwapStart, onSwapSuccess, onSwapError } = options;
  const [step, setStep] = useState<SwapStep>({ type: 'idle' });
  const { address } = useAccount();
  const { writeContractAsync: writeContract } = useWriteContract();

  const executeSwap = useCallback(
    async (params: {
      tokenIn: Token;
      tokenOut: Token;
      amountIn: string;
      quote: Quote;
      customSlippage: number;
      partnerId?: string;
      needsApproval: boolean;
    }) => {
      const { tokenIn, tokenOut, amountIn, quote, customSlippage, partnerId, needsApproval } = params;

      if (!quote || !address) return;

      const amountInWei = BigInt(Math.floor(parseFloat(amountIn) * Math.pow(10, tokenIn.decimals)));
      const minAmountOut = (BigInt(quote.amountOut) * BigInt(Math.floor((1 - customSlippage / 100) * 10000))) / 10000n;

      const isNativeIn = tokenIn.isNative === true;
      const isNativeOut = tokenOut.isNative === true;
      const swapTokenIn = isNativeIn ? WAVAX_ADDRESS : tokenIn.address;

      const totalSteps = isNativeOut || isNativeIn ? 4 : 3;

      try {
        setStep({ type: 'idle' });
        onSwapStart?.(quote);

        // Step 1: Wrap AVAX if needed
        if (isNativeIn) {
          setStep({ type: 'wrap', label: `Step 1/${totalSteps}: Wrapping AVAX to WAVAX...` });
          await writeContract({
            address: WAVAX_ADDRESS as `0x${string}`,
            abi: WAVAX_ABI,
            functionName: 'deposit',
            value: amountInWei,
          });
        }

        // Step 2: Approve if needed
        if (needsApproval || isNativeIn) {
          const label = isNativeIn
            ? `Step 2/${totalSteps}: Approving WAVAX...`
            : `Step 2/${totalSteps}: Approving tokens...`;
          setStep({ type: 'approve', label });
          await writeContract({
            address: swapTokenIn as `0x${string}`,
            abi: ERC20_ABI,
            functionName: 'approve',
            args: [DEX_ROUTER_ADDRESS as `0x${string}`, amountInWei],
          });
        }

        // Step 3: Execute swap
        const swapStepNum = isNativeIn ? 3 : 2;
        setStep({ type: 'swap', label: `Step ${swapStepNum}/${totalSteps}: Executing Swap...` });

        const hash = await writeContract({
          address: DEX_ROUTER_ADDRESS as `0x${string}`,
          abi: DEX_ROUTER_ABI,
          functionName: 'swapBestRouteWithPartner',
          args: [
            swapTokenIn as `0x${string}`,
            (isNativeOut ? WAVAX_ADDRESS : tokenOut.address) as `0x${string}`,
            amountInWei,
            minAmountOut,
            address as `0x${string}`,
            partnerId || 'owner',
            BigInt(DEFAULT_PARTNER_FEE_BPS),
          ],
        });

        // Step 4: Unwrap if needed
        if (isNativeOut) {
          setStep({ type: 'unwrap', label: `Step 4/${totalSteps}: Unwrapping WAVAX to AVAX...` });
          await writeContract({
            address: WAVAX_ADDRESS as `0x${string}`,
            abi: WAVAX_ABI,
            functionName: 'withdraw',
            args: [BigInt(quote.amountOut)],
          });
        }

        setStep({ type: 'success', hash });
        onSwapSuccess?.({ hash });
      } catch (err: any) {
        const msg = err.shortMessage || err.message || 'Swap failed';
        setStep({ type: 'error', message: msg });
        onSwapError?.(new Error(msg));
      }
    },
    [address, writeContract, onSwapStart, onSwapSuccess, onSwapError]
  );

  const reset = useCallback(() => {
    setStep({ type: 'idle' });
  }, []);

  return { step, executeSwap, reset };
}
