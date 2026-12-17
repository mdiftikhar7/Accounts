import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Search, ChevronDown, X, Check } from 'lucide-react';
import { AccountHead } from '../types';

interface AccountHeadSearchSelectProps {
  accounts: AccountHead[];
  value: string;
  onChange: (accountId: string) => void;
  placeholder?: string;
  emptyOptionLabel?: string;
  allowClear?: boolean;
  className?: string;
  size?: 'sm' | 'md';
}

export const AccountHeadSearchSelect: React.FC<AccountHeadSearchSelectProps> = ({
  accounts,
  value,
  onChange,
  placeholder = '-- Select Account Head --',
  emptyOptionLabel,
  allowClear = false,
  className = '',
  size = 'sm',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
  }>({ top: 0, left: 0, width: 320, openUpward: false });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === value),
    [accounts, value]
  );

  const filteredAccounts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.type.toLowerCase().includes(q) ||
        a.category.toLowerCase().replace(/_/g, ' ').includes(q)
    );
  }, [accounts, query]);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dropdownHeight = 270;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < dropdownHeight && spaceAbove > spaceBelow;
    const width = Math.max(rect.width, 320);
    const maxLeft = Math.max(8, window.innerWidth - width - 8);

    setCoords({
      top: openUpward ? rect.top - 4 : rect.bottom + 4,
      left: Math.min(rect.left, maxLeft),
      width,
      openUpward,
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    setHighlightedIdx(0);

    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 0);

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleScrollOrResize = () => updatePosition();

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen]);

  useEffect(() => {
    setHighlightedIdx(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-option-idx="${highlightedIdx}"]`
    );
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIdx, isOpen]);

  const handleSelect = (accountId: string) => {
    onChange(accountId);
    setIsOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        filteredAccounts.length > 0 ? Math.min(prev + 1, filteredAccounts.length - 1) : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const picked = filteredAccounts[highlightedIdx];
      if (picked) {
        handleSelect(picked.id);
      }
    }
  };

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (!isOpen) {
            setQuery('');
            updatePosition();
          }
          setIsOpen((prev) => !prev);
        }}
        title={
          selectedAccount
            ? `${selectedAccount.code} - ${selectedAccount.name} (${selectedAccount.type})`
            : placeholder
        }
        className={`w-full text-xs border flex items-center justify-between gap-1.5 text-left transition bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
          size === 'md'
            ? `rounded-lg pl-3 py-2.5 ${allowClear && value ? 'pr-12' : 'pr-3'}`
            : `rounded-md pl-2 py-1.5 ${allowClear && value ? 'pr-12' : 'pr-2'}`
        } ${
          isOpen ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-slate-300 hover:border-slate-400'
        }`}
      >
        <span
          className={`truncate ${size === 'md' ? 'font-semibold' : 'font-medium'} ${
            selectedAccount ? 'text-slate-900' : 'text-slate-400'
          }`}
        >
          {selectedAccount
            ? size === 'md'
              ? `${selectedAccount.code} - ${selectedAccount.name} (${selectedAccount.type} • ${selectedAccount.category})`
              : `${selectedAccount.code} - ${selectedAccount.name}`
            : placeholder}
        </span>

        <ChevronDown
          className={`${size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5'} text-slate-400 shrink-0 transition-transform ${
            isOpen ? 'rotate-180 text-emerald-600' : ''
          }`}
        />
      </button>

      {allowClear && value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-7 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-rose-600 rounded z-10"
          title="Clear selected account head"
          aria-label="Clear selected account head"
        >
          <X className="w-3 h-3" />
        </button>
      )}

      {isOpen &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              position: 'fixed',
              top: coords.openUpward ? undefined : coords.top,
              bottom: coords.openUpward ? window.innerHeight - coords.top : undefined,
              left: coords.left,
              width: coords.width,
              zIndex: 120,
            }}
            className="bg-white border border-slate-300 rounded-xl shadow-xl overflow-hidden text-xs"
          >
            {/* Search Box */}
            <div className="p-2 border-b border-slate-200 bg-slate-50">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Search account head by name or code..."
                  className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-2 top-1.5 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Options List */}
            <div ref={listRef} className="max-h-56 overflow-y-auto divide-y divide-slate-100">
              {emptyOptionLabel && (
                <button
                  type="button"
                  onClick={() => handleSelect('')}
                  className={`w-full px-3 py-2 text-left flex items-center justify-between hover:bg-slate-50 transition ${
                    value === '' ? 'bg-emerald-50 text-emerald-800 font-bold' : 'text-slate-600 font-medium'
                  }`}
                >
                  <span>{emptyOptionLabel}</span>
                  {value === '' && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                </button>
              )}

              {filteredAccounts.length === 0 ? (
                <div className="px-3 py-5 text-center text-slate-400">
                  No account head matching &ldquo;{query}&rdquo;
                </div>
              ) : (
                filteredAccounts.map((acc, idx) => {
                  const isSelected = acc.id === value;
                  const isHighlighted = idx === highlightedIdx;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      data-option-idx={idx}
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      onClick={() => handleSelect(acc.id)}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition ${
                        isSelected
                          ? 'bg-emerald-50 text-emerald-900'
                          : isHighlighted
                          ? 'bg-slate-100 text-slate-900'
                          : 'text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-slate-500 shrink-0">
                          {acc.code}
                        </span>
                        <span className={`truncate ${isSelected ? 'font-bold' : 'font-medium'}`}>
                          {acc.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] uppercase font-semibold text-slate-400">
                          {acc.type}
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
