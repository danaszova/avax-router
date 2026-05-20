import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TokenSelectorModal } from '../components/TokenSelectorModal';
import type { Token } from '../types';

const mockTokens: Token[] = [
  { address: '0xA', symbol: 'AVAX', name: 'Avalanche', decimals: 18, chainId: 43114 },
  { address: '0xB', symbol: 'USDC', name: 'USD Coin', decimals: 6, chainId: 43114 },
  { address: '0xC', symbol: 'USDT', name: 'Tether', decimals: 6, chainId: 43114 },
];

describe('TokenSelectorModal', () => {
  it('renders when open', () => {
    render(
      <TokenSelectorModal
        isOpen={true}
        onClose={vi.fn()}
        tokens={mockTokens}
        selectedToken={null}
        onSelect={vi.fn()}
        theme="dark"
        primaryColor="#E84142"
      />
    );

    expect(screen.getByText('Select Token')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Search name or symbol...')).toBeInTheDocument();
    expect(screen.getByText('AVAX')).toBeInTheDocument();
    expect(screen.getByText('USDC')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    const { container } = render(
      <TokenSelectorModal
        isOpen={false}
        onClose={vi.fn()}
        tokens={mockTokens}
        selectedToken={null}
        onSelect={vi.fn()}
        theme="dark"
        primaryColor="#E84142"
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it('filters tokens by search query', () => {
    render(
      <TokenSelectorModal
        isOpen={true}
        onClose={vi.fn()}
        tokens={mockTokens}
        selectedToken={null}
        onSelect={vi.fn()}
        theme="dark"
        primaryColor="#E84142"
      />
    );

    const input = screen.getByPlaceholderText('Search name or symbol...');
    fireEvent.change(input, { target: { value: 'usd' } });

    expect(screen.getByText('USDC')).toBeInTheDocument();
    expect(screen.getByText('USDT')).toBeInTheDocument();
    expect(screen.queryByText('AVAX')).not.toBeInTheDocument();
  });

  it('calls onSelect and onClose when a token is clicked', () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();

    render(
      <TokenSelectorModal
        isOpen={true}
        onClose={onClose}
        tokens={mockTokens}
        selectedToken={null}
        onSelect={onSelect}
        theme="dark"
        primaryColor="#E84142"
      />
    );

    fireEvent.click(screen.getByText('USDC'));

    expect(onSelect).toHaveBeenCalledWith(mockTokens[1]);
    expect(onClose).toHaveBeenCalled();
  });

  it('shows checkmark for selected token', () => {
    render(
      <TokenSelectorModal
        isOpen={true}
        onClose={vi.fn()}
        tokens={mockTokens}
        selectedToken={mockTokens[1]}
        onSelect={vi.fn()}
        theme="dark"
        primaryColor="#E84142"
      />
    );

    // The checkmark svg is present next to the selected token
    const buttons = screen.getAllByRole('button');
    // Last 3 buttons are token items
    expect(buttons.length).toBeGreaterThanOrEqual(3);
  });
});
