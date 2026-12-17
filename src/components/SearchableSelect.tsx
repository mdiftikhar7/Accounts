import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Search, ChevronDown, X, Check } from 'lucide-react';

export interface SearchableSelectOption {
  id: string;
  code: string;
  name: string;
  subtitle?: string;
  badge?: string;
}

interface SearchableSelectProps {
  options: SearchableSelectOption[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  allowClear?: boolean;
  className?: string;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  options,
  value,
  onChange,
  placeholder = '-- Select Option --',
  searchPlaceholder = 'Search by name or code...',
  emptyMessage = 'No matching account found',
  allowClear = false,
  className = '',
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

  const selectedOption = useMemo(
    () => options.find((opt) => opt.id === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.name.toLowerCase().includes(q) ||
        opt.code.toLowerCase().includes(q) ||
        (opt.subtitle && opt.subtitle.toLowerCase().includes(q)) ||
        (opt.badge && opt.badge.toLowerCase().includes(q))
    );
  }, [options, query]);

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
  }, [query, options]);

  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-option-idx="${highlightedIdx}"]`
    );
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIdx, isOpen]);

  const handleSelect = (id: string) => {
    onChange(id);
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
        filteredOptions.length > 0 ? Math.min(prev + 1, filteredOptions.length - 1) : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const picked = filteredOptions[highlightedIdx];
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
          selectedOption
            ? `${selectedOption.code} - ${selectedOption.name}${
                selectedOption.subtitle ? ` (${selectedOption.subtitle})` : ''
              }`
            : placeholder
        }
        className={`w-full text-xs border rounded-lg pl-3 py-2.5 flex items-center justify-between gap-2 text-left transition bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
          allowClear && value ? 'pr-12' : 'pr-3'
        } ${
          isOpen
            ? 'border-emerald-500 ring-2 ring-emerald-500/20'
            : 'border-slate-300 hover:border-slate-400'
        }`}
      >
        <div className="min-w-0 flex items-center gap-2">
          {selectedOption ? (
            <>
              <span className="font-mono font-bold text-slate-500 shrink-0">
                {selectedOption.code}
              </span>
              <span className="truncate font-semibold text-slate-900">
                {selectedOption.name}
              </span>
              {selectedOption.subtitle && (
                <span className="hidden sm:inline truncate text-slate-500 font-medium">
                  ({selectedOption.subtitle})
                </span>
              )}
            </>
          ) : (
            <span className="truncate font-medium text-slate-400">{placeholder}</span>
          )}
        </div>

        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
            isOpen ? 'rotate-180 text-emerald-600' : ''
          }`}
        />
      </button>

      {allowClear && value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-8 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-rose-600 rounded z-10"
          title="Clear selection"
          aria-label="Clear selection"
        >
          <X className="w-3.5 h-3.5" />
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
            <div className="p-2 border-b border-slate-200 bg-slate-50">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={searchPlaceholder}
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

            <div ref={listRef} className="max-h-60 overflow-y-auto divide-y divide-slate-100">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-5 text-center text-slate-400">
                  {emptyMessage} &ldquo;{query}&rdquo;
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.id === value;
                  const isHighlighted = idx === highlightedIdx;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-option-idx={idx}
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      onClick={() => handleSelect(opt.id)}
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
                          {opt.code}
                        </span>
                        <span className={`truncate ${isSelected ? 'font-bold' : 'font-medium'}`}>
                          {opt.name}
                        </span>
                        {opt.subtitle && (
                          <span className="truncate text-[11px] text-slate-500">
                            ({opt.subtitle})
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {opt.badge && (
                          <span className="text-[10px] uppercase font-semibold text-slate-400">
                            {opt.badge}
                          </span>
                        )}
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
