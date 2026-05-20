import React, { useState } from 'react';
import { Token } from '../types';

interface TokenSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  tokens: Token[];
  selectedToken: Token | null;
  onSelect: (token: Token) => void;
  theme: 'light' | 'dark';
  primaryColor: string;
  title?: string;
}

export const TokenSelectorModal: React.FC<TokenSelectorModalProps> = ({
  isOpen,
  onClose,
  tokens,
  selectedToken,
  onSelect,
  theme,
  primaryColor,
  title = 'Select Token',
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) return null;

  const filteredTokens = tokens.filter(
    (t) =>
      t.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 sm:absolute sm:inset-0 z-50 p-0 sm:p-4 animate-in fade-in duration-200 flex items-end sm:items-stretch bg-black/40 sm:bg-transparent backdrop-blur-sm sm:backdrop-blur-none">
      <div
        className="w-full h-[85vh] sm:h-full rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: theme === 'dark' ? '#121213' : '#F9F9F9',
          border: `1px solid ${theme === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
          boxShadow: '0 -20px 40px rgba(0,0,0,0.5)',
        }}
      >
        <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto mt-3 sm:hidden" />
        <div
          className="p-4 border-b flex items-center justify-between"
          style={{ borderColor: theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }}
        >
          <h3 className="text-sm font-black uppercase tracking-widest opacity-60">{title}</h3>
          <button onClick={onClose} className="opacity-40 hover:opacity-100 transition-opacity">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <div className="p-4">
          <input
            autoFocus
            type="text"
            placeholder="Search name or symbol..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm font-bold outline-none focus:border-red-500/50 transition-colors"
            style={{ backgroundColor: theme === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)' }}
          />
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {filteredTokens.map((token) => (
            <button
              key={token.address}
              onClick={() => {
                onSelect(token);
                onClose();
                setSearchQuery('');
              }}
              className="w-full flex items-center justify-between p-3 rounded-2xl hover:bg-white/5 transition-colors group"
            >
              <div className="flex items-center gap-3">
                {token.logoURI ? (
                  <img src={token.logoURI} alt={token.symbol} className="w-8 h-8 rounded-full" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold">?</div>
                )}
                <div className="text-left">
                  <p className="text-sm font-black">{token.symbol}</p>
                  <p className="text-[10px] font-bold opacity-40">{token.name}</p>
                </div>
              </div>
              {selectedToken?.address === token.address && (
                <div style={{ color: primaryColor }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
