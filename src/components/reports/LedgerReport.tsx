import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Download, Calendar, ChevronDown, Search, X, Check } from 'lucide-react';
import { AccountHead, Voucher, CompanyProfile, FinancialYear } from '../../types';
import { calculateAccountLedger } from '../../utils/accountingEngine';
import { formatBDT, formatDateBD } from '../../utils/formatters';
import { PdfDownloadButton } from '../PdfDownloadButton';
import { ReportPrintButton } from '../ReportPrintButton';

interface LedgerReportProps {
  company: CompanyProfile;
  accounts: AccountHead[];
  vouchers: Voucher[];
  activeFY?: FinancialYear;
  financialYears?: FinancialYear[];
  onSelectFY?: (id: string) => void;
}

const MONTHS_UPPER = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];

function formatDateDDMMMYY(dateStr: string | undefined): string {
  if (!dateStr) return '-';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!match) return dateStr;
  const [, yyyy, mm, dd] = match;
  const monthIdx = Number(mm) - 1;
  const mLabel = MONTHS_UPPER[monthIdx] || mm;
  return `${dd}-${mLabel}-${yyyy.slice(-2)}`;
}

interface AccountHeadSplitSelectProps {
  accounts: AccountHead[];
  value: string;
  onChange: (accountId: string) => void;
}

const AccountHeadSplitSelect: React.FC<AccountHeadSplitSelectProps> = ({
  accounts,
  value,
  onChange,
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

  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const sortedAccounts = useMemo(
    () => [...accounts].sort((a, b) => a.code.localeCompare(b.code)),
    [accounts]
  );

  const selectedAccount = useMemo(
    () => sortedAccounts.find((a) => a.id === value),
    [sortedAccounts, value]
  );

  const filteredAccounts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sortedAccounts;
    return sortedAccounts.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.type.toLowerCase().includes(q) ||
        a.category.toLowerCase().replace(/_/g, ' ').includes(q)
    );
  }, [sortedAccounts, query]);

  const updatePosition = () => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dropdownHeight = 280;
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
        containerRef.current?.contains(target) ||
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
  }, [query, sortedAccounts]);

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

  const displayValue = selectedAccount
    ? `${selectedAccount.code} - ${selectedAccount.name}`
    : '';

  return (
    <div ref={containerRef} className="relative">
      <div
        className={`h-12 rounded-lg border flex items-stretch overflow-hidden transition ${
          isOpen
            ? 'border-blue-500 ring-2 ring-blue-500/20 bg-white'
            : selectedAccount
            ? 'border-slate-300 bg-white hover:border-slate-400'
            : 'border-slate-200 bg-slate-50/80 hover:bg-white hover:border-slate-300'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            if (!isOpen) {
              setQuery('');
              updatePosition();
            }
            setIsOpen((prev) => !prev);
          }}
          title={displayValue || 'Accounts Head'}
          className="flex-1 min-w-0 px-3.5 text-left flex flex-col justify-center cursor-pointer focus:outline-none"
        >
          {selectedAccount ? (
            <>
              <span className="text-[10px] font-medium text-slate-500 leading-tight">
                Accounts Head
              </span>
              <span className="text-xs font-semibold text-slate-900 truncate mt-0.5">
                {displayValue}
              </span>
            </>
          ) : (
            <span className="text-xs font-medium text-slate-500 truncate">
              Accounts Head
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            if (!isOpen) {
              setQuery('');
              updatePosition();
            }
            setIsOpen((prev) => !prev);
          }}
          className="w-10 flex items-center justify-center text-slate-500 hover:bg-slate-100/70 transition shrink-0 cursor-pointer focus:outline-none"
          aria-label="Toggle Accounts Head"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform ${
              isOpen ? 'rotate-180 text-blue-600' : ''
            }`}
          />
        </button>
      </div>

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
                  placeholder="Search account head by name or code..."
                  className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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

            <div ref={listRef} className="max-h-64 overflow-y-auto divide-y divide-slate-100">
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
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition cursor-pointer ${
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

export const LedgerReport: React.FC<LedgerReportProps> = ({
  company,
  accounts,
  vouchers,
  activeFY,
  financialYears = [],
  onSelectFY,
}) => {
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    accounts.find((a) => a.code === '1120')?.id || accounts[0]?.id || ''
  );
  const [startDate, setStartDate] = useState(activeFY?.startDate || '2025-07-01');
  const [endDate, setEndDate] = useState(activeFY?.endDate || '2026-06-30');
  const printRef = useRef<HTMLDivElement>(null);

  const fromDateInputRef = useRef<HTMLInputElement>(null);
  const toDateInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeFY) {
      setStartDate(activeFY.startDate);
      setEndDate(activeFY.endDate);
    }
  }, [activeFY]);

  useEffect(() => {
    if (accounts.length === 0) {
      if (selectedAccountId !== '') setSelectedAccountId('');
      return;
    }
    if (selectedAccountId && !accounts.some((a) => a.id === selectedAccountId)) {
      setSelectedAccountId(accounts.find((a) => a.code === '1120')?.id || accounts[0].id);
    }
  }, [accounts, selectedAccountId]);

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);
  const ledgerResult = selectedAccount
    ? calculateAccountLedger(selectedAccount, vouchers, startDate, endDate)
    : null;

  const openDatePicker = (ref: React.RefObject<HTMLInputElement | null>) => {
    const input = ref.current as (HTMLInputElement & { showPicker?: () => void }) | null;
    if (!input) return;
    if (typeof input.showPicker === 'function') {
      try {
        input.showPicker();
        return;
      } catch {
        // Fallback to focus/click
      }
    }
    input.focus();
    input.click();
  };

  const handleExportCSV = () => {
    if (!ledgerResult || !selectedAccount) return;

    const headers = ['SL', 'Date', 'Voucher No', 'Type', 'Party', 'Narration', 'Debit (BDT)', 'Credit (BDT)', 'Balance (BDT)'];
    const rows = [
      [`GENERAL LEDGER STATEMENT: ${selectedAccount.code} - ${selectedAccount.name}`],
      [`Company: ${company.companyName}`],
      [`Financial Year: ${activeFY?.name || 'FY 2025-2026'}`],
      [`Period: ${startDate} to ${endDate}`],
      [''],
      headers,
      ['', 'Opening Balance', '', '', '', '', '', '', ledgerResult.openingBalance.toFixed(2)],
      ...ledgerResult.rows.map((r, idx) => [
        String(idx + 1),
        r.date,
        r.voucherNo,
        r.voucherType,
        `"${(r.partyName || '').replace(/"/g, '""')}"`,
        `"${r.narration.replace(/"/g, '""')}"`,
        r.debit.toFixed(2),
        r.credit.toFixed(2),
        r.runningBalance.toFixed(2),
      ]),
      ['', 'Total', '', '', '', '', ledgerResult.totalDebit.toFixed(2), ledgerResult.totalCredit.toFixed(2), ledgerResult.closingBalance.toFixed(2)]
    ];

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map(e => Array.isArray(e) ? e.join(',') : e).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Ledger_${selectedAccount.code}_${activeFY?.name || 'FY'}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* General Ledger Report Filter Card (Matches Reference Layout) */}
      <div className="no-print bg-white rounded-xl border border-slate-200 shadow-xs">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold text-slate-900">General Ledger Report</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Running debit, credit, and progressive balance transactions filtered by Financial Year, Date Range &amp; Accounts Head.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-nowrap">
            <button
              type="button"
              onClick={handleExportCSV}
              className="h-9 inline-flex items-center space-x-1.5 px-3.5 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Export CSV</span>
            </button>
            <PdfDownloadButton
              targetRef={printRef}
              fileName={`General_Ledger_${selectedAccount?.code || 'Account'}_${startDate}_to_${endDate}`}
              orientation="portrait"
            />
            <ReportPrintButton
              targetRef={printRef}
              fileName={`General_Ledger_${selectedAccount?.code || 'Account'}_${startDate}_to_${endDate}`}
              orientation="portrait"
              label="Print Report"
            />
          </div>
        </div>

        {/* Single-Row 4-Column Filter Bar: Financial Year | From Date | To Date | Accounts Head */}
        <div className="p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
            {/* Financial Year */}
            <div className="lg:col-span-4 relative h-12 rounded-lg border border-slate-300 bg-white px-3.5 flex flex-col justify-center hover:border-slate-400 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition">
              <label className="text-[10px] font-medium text-slate-500 leading-tight pointer-events-none">
                Financial Year
              </label>
              <select
                value={activeFY?.id || ''}
                onChange={(e) => onSelectFY?.(e.target.value)}
                className="w-full appearance-none bg-transparent text-xs font-semibold text-slate-900 pr-6 mt-0.5 focus:outline-none cursor-pointer"
              >
                {financialYears.length > 0 ? (
                  financialYears.map((fy) => (
                    <option key={fy.id} value={fy.id}>
                      {fy.name} {fy.isCurrent ? '(Active)' : ''}
                    </option>
                  ))
                ) : (
                  <option value="">{activeFY?.name || '2025-2026'}</option>
                )}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* From Date */}
            <div
              onClick={() => openDatePicker(fromDateInputRef)}
              className="lg:col-span-2 relative h-12 rounded-lg border border-slate-300 bg-white flex items-stretch overflow-hidden hover:border-slate-400 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition cursor-pointer"
            >
              <div className="flex-1 min-w-0 px-3 flex flex-col justify-center">
                <span className="text-[10px] font-medium text-slate-500 leading-tight">
                  From Date
                </span>
                <span className="text-xs font-semibold text-slate-900 mt-0.5 tracking-wide truncate">
                  {formatDateDDMMMYY(startDate)}
                </span>
              </div>
              <div className="w-10 border-l border-slate-200 bg-slate-50/70 hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <input
                ref={fromDateInputRef}
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="From Date"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>

            {/* To Date */}
            <div
              onClick={() => openDatePicker(toDateInputRef)}
              className="lg:col-span-2 relative h-12 rounded-lg border border-slate-300 bg-white flex items-stretch overflow-hidden hover:border-slate-400 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition cursor-pointer"
            >
              <div className="flex-1 min-w-0 px-3 flex flex-col justify-center">
                <span className="text-[10px] font-medium text-slate-500 leading-tight">
                  To Date
                </span>
                <span className="text-xs font-semibold text-slate-900 mt-0.5 tracking-wide truncate">
                  {formatDateDDMMMYY(endDate)}
                </span>
              </div>
              <div className="w-10 border-l border-slate-200 bg-slate-50/70 hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <input
                ref={toDateInputRef}
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-label="To Date"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>

            {/* Accounts Head */}
            <div className="lg:col-span-4">
              <AccountHeadSplitSelect
                accounts={accounts}
                value={selectedAccountId}
                onChange={setSelectedAccountId}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Printable Ledger Sheet */}
      <div ref={printRef} className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 print-container">
        {/* Header Block on Paper */}
        <div className="text-center pb-4 mb-4 border-b-2 border-slate-900">
          <h2 className="text-xl font-black uppercase text-slate-950">{company.legalName || company.companyName}</h2>
          <p className="text-xs text-slate-600">{company.address}, {company.city} | BIN: {company.binNumber}</p>
          <div className="mt-2 inline-block px-4 py-1 bg-slate-100 rounded text-xs font-bold uppercase tracking-wider text-slate-900 border border-slate-300">
            GENERAL LEDGER: {selectedAccount?.code} - {selectedAccount?.name}
          </div>
          <div className="text-[11px] text-slate-600 mt-1 font-mono">
            Financial Year: <span className="font-bold text-slate-900">{activeFY?.name || 'FY 2025-2026'}</span> | Period: {formatDateBD(startDate)} to {formatDateBD(endDate)}
          </div>
        </div>

        {/* Ledger Summary Stats */}
        {ledgerResult && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 border border-slate-200/90 rounded-xl mb-4 text-xs shadow-2xs">
            <div className="bg-white p-3 rounded-lg border border-slate-200">
              <span className="text-slate-500 font-semibold block text-[11px] uppercase tracking-wider">Fiscal Opening:</span>
              <span className="font-mono font-bold text-slate-900 text-sm mt-0.5 block">
                {formatBDT(ledgerResult.openingBalance, { system: company.numberingSystem, symbol: company.currencySymbol })} ({ledgerResult.openingType.toUpperCase()})
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-slate-200">
              <span className="text-slate-500 font-semibold block text-[11px] uppercase tracking-wider">Period Total Debit:</span>
              <span className="font-mono font-bold text-emerald-700 text-sm mt-0.5 block">
                {formatBDT(ledgerResult.totalDebit, { system: company.numberingSystem, symbol: company.currencySymbol })}
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-slate-200">
              <span className="text-slate-500 font-semibold block text-[11px] uppercase tracking-wider">Period Total Credit:</span>
              <span className="font-mono font-bold text-rose-700 text-sm mt-0.5 block">
                {formatBDT(ledgerResult.totalCredit, { system: company.numberingSystem, symbol: company.currencySymbol })}
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-slate-200">
              <span className="text-slate-500 font-semibold block text-[11px] uppercase tracking-wider">Closing Balance:</span>
              <span className="font-mono font-black text-slate-950 text-sm mt-0.5 block">
                {formatBDT(ledgerResult.closingBalance, { system: company.numberingSystem, symbol: company.currencySymbol })} ({ledgerResult.closingType.toUpperCase()})
              </span>
            </div>
          </div>
        )}

        {/* Ledger Table */}
        <table className="w-full text-left text-xs border-collapse border border-slate-300">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-800 uppercase tracking-wider">
              <th className="py-2.5 px-2.5 border-r border-slate-300 w-12 text-center">SL</th>
              <th className="py-2.5 px-3 border-r border-slate-300 w-24">Date</th>
              <th className="py-2.5 px-3 border-r border-slate-300 w-28">Voucher #</th>
              <th className="py-2.5 px-3 border-r border-slate-300 w-20 text-center">Type</th>
              <th className="py-2.5 px-3 border-r border-slate-300">Particulars / Narration</th>
              <th className="py-2.5 px-3 border-r border-slate-300 text-right w-28">Debit ৳</th>
              <th className="py-2.5 px-3 border-r border-slate-300 text-right w-28">Credit ৳</th>
              <th className="py-2.5 px-3 text-right w-32">Balance ৳</th>
            </tr>
          </thead>
          <tbody key={`${selectedAccountId}-${startDate}-${endDate}`} className="divide-y divide-slate-200">
            {/* Opening Balance Row */}
            {ledgerResult && (
              <tr className="bg-slate-50 font-bold">
                <td className="py-2.5 px-2.5 border-r border-slate-200 font-mono text-slate-400 text-center">-</td>
                <td className="py-2.5 px-3 border-r border-slate-200 font-mono text-slate-500">
                  {formatDateBD(startDate)}
                </td>
                <td className="py-2.5 px-3 border-r border-slate-200 font-mono text-slate-500 text-center">-</td>
                <td className="py-2.5 px-3 border-r border-slate-200 uppercase text-[10px] text-slate-600 text-center">OB</td>
                <td className="py-2.5 px-3 border-r border-slate-200 text-slate-700 italic">
                  Opening Balance as of Period Start ({formatDateBD(startDate)})
                </td>
                <td className="py-2.5 px-3 border-r border-slate-200 text-right font-mono font-bold text-emerald-800">
                  {ledgerResult.openingType === 'debit' ? formatBDT(ledgerResult.openingBalance, { showSymbol: false, system: company.numberingSystem }) : '-'}
                </td>
                <td className="py-2.5 px-3 border-r border-slate-200 text-right font-mono font-bold text-rose-800">
                  {ledgerResult.openingType === 'credit' ? formatBDT(ledgerResult.openingBalance, { showSymbol: false, system: company.numberingSystem }) : '-'}
                </td>
                <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                  {formatBDT(ledgerResult.openingBalance, { showSymbol: false, system: company.numberingSystem })} {ledgerResult.openingType === 'debit' ? 'Dr' : 'Cr'}
                </td>
              </tr>
            )}

            {/* Row Entries */}
            {ledgerResult && ledgerResult.rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-6 text-center text-slate-400 italic">
                  No vouchers recorded for this account in the selected financial year period.
                </td>
              </tr>
            ) : (
              ledgerResult?.rows.map((r, idx) => (
                <tr key={`${r.id}-${idx}`} className="hover:bg-slate-50/70 transition">
                  <td className="py-2 px-2.5 border-r border-slate-200 font-mono font-bold text-slate-500 text-center">
                    {idx + 1}
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200 font-mono text-slate-600 whitespace-nowrap">
                    {formatDateBD(r.date)}
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200 font-mono font-bold text-slate-900">
                    {r.voucherNo}
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200 font-bold uppercase text-[10px] text-center text-slate-600">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono">
                      {r.voucherType}
                    </span>
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200">
                    <div className="font-semibold text-slate-900">{r.narration}</div>
                    {r.partyName && (
                      <div className="text-[10px] text-slate-500 font-medium">Party: {r.partyName}</div>
                    )}
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200 text-right font-mono font-bold text-emerald-800">
                    {r.debit > 0 ? formatBDT(r.debit, { showSymbol: false, system: company.numberingSystem }) : '-'}
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200 text-right font-mono font-bold text-rose-800">
                    {r.credit > 0 ? formatBDT(r.credit, { showSymbol: false, system: company.numberingSystem }) : '-'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-bold text-slate-950">
                    {formatBDT(Math.abs(r.runningBalance), { showSymbol: false, system: company.numberingSystem })}{' '}
                    <span className="text-[10px] font-bold text-slate-500">{r.runningBalance >= 0 ? 'Dr' : 'Cr'}</span>
                  </td>
                </tr>
              ))
            )}

            {/* Total Summary Row with Accounting Double Line */}
            {ledgerResult && (
              <tr className="bg-slate-100 font-black border-t-2 border-b-4 border-double border-slate-900 text-xs">
                <td colSpan={5} className="py-3 px-3 border-r border-slate-300 text-right uppercase text-slate-950 font-bold">
                  Period Activity &amp; Closing Balance:
                </td>
                <td className="py-3 px-3 border-r border-slate-300 text-right font-mono text-emerald-950 font-black">
                  {formatBDT(ledgerResult.totalDebit, { symbol: company.currencySymbol, system: company.numberingSystem })}
                </td>
                <td className="py-3 px-3 border-r border-slate-300 text-right font-mono text-rose-950 font-black">
                  {formatBDT(ledgerResult.totalCredit, { symbol: company.currencySymbol, system: company.numberingSystem })}
                </td>
                <td className="py-3 px-3 text-right font-mono text-slate-950 font-black">
                  {formatBDT(ledgerResult.closingBalance, { symbol: company.currencySymbol, system: company.numberingSystem })}{' '}
                  <span className="text-[10px] font-bold text-slate-600">{ledgerResult.closingType === 'debit' ? 'Dr' : 'Cr'}</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
