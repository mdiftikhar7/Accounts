import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  Calendar,
  ChevronDown,
  Search,
  X,
  Check,
} from 'lucide-react';
import {
  AccountHead,
  Customer,
  Vendor,
  Employee,
  BankBranch,
  Voucher,
  SalesInvoice,
  PurchaseInvoice,
  CompanyProfile,
  FinancialYear,
} from '../../types';
import { calculateSubLedger } from '../../utils/accountingEngine';
import { formatBDT, formatDateBD } from '../../utils/formatters';
import { PdfDownloadButton } from '../PdfDownloadButton';
import { ReportPrintButton } from '../ReportPrintButton';

export type SubLedgerPartyType = 'customer' | 'vendor' | 'employee' | 'bank';

interface SubLedgerReportProps {
  company: CompanyProfile;
  accounts?: AccountHead[];
  customers: Customer[];
  vendors: Vendor[];
  employees: Employee[];
  banks: BankBranch[];
  vouchers: Voucher[];
  salesInvoices: SalesInvoice[];
  purchaseInvoices: PurchaseInvoice[];
  activeFY?: FinancialYear;
  financialYears?: FinancialYear[];
  onSelectFY?: (id: string) => void;
}

interface SplitSelectOption {
  id: string;
  code?: string;
  label: string;
  subtitle?: string;
  badge?: string;
}

interface SplitSearchSelectProps {
  label: string;
  placeholder: string;
  options: SplitSelectOption[];
  value: string;
  onChange: (id: string) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
  allowClear?: boolean;
}

const SplitSearchSelect: React.FC<SplitSearchSelectProps> = ({
  label,
  placeholder,
  options,
  value,
  onChange,
  searchable = true,
  searchPlaceholder = 'Search by name or code...',
  emptyMessage = 'No matching option found',
  allowClear = false,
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

  const selectedOption = useMemo(
    () => options.find((opt) => opt.id === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.code && opt.code.toLowerCase().includes(q)) ||
        (opt.subtitle && opt.subtitle.toLowerCase().includes(q)) ||
        (opt.badge && opt.badge.toLowerCase().includes(q))
    );
  }, [options, query]);

  const updatePosition = () => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dropdownHeight = 280;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < dropdownHeight && spaceAbove > spaceBelow;
    const width = Math.max(rect.width, 300);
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

  const hasSelection = Boolean(selectedOption && selectedOption.id !== '');
  const displayValue = selectedOption
    ? selectedOption.code
      ? `${selectedOption.code} - ${selectedOption.label}`
      : selectedOption.label
    : '';

  return (
    <div ref={containerRef} className="relative">
      <div
        className={`h-12 rounded-lg border flex items-stretch overflow-hidden transition ${
          isOpen
            ? 'border-blue-500 ring-2 ring-blue-500/20 bg-white'
            : hasSelection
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
          title={displayValue || placeholder}
          className="flex-1 min-w-0 px-3.5 text-left flex flex-col justify-center cursor-pointer focus:outline-none"
        >
          {hasSelection ? (
            <>
              <span className="text-[10px] font-medium text-slate-500 leading-tight">
                {label}
              </span>
              <span className="text-xs font-semibold text-slate-900 truncate mt-0.5">
                {displayValue}
              </span>
            </>
          ) : (
            <span className="text-xs font-medium text-slate-500 truncate">
              {placeholder}
            </span>
          )}
        </button>

        {allowClear && hasSelection && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            className="px-2 text-slate-400 hover:text-rose-600 flex items-center justify-center transition cursor-pointer"
            title={`Clear ${label}`}
            aria-label={`Clear ${label}`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (!isOpen) {
              setQuery('');
              updatePosition();
            }
            setIsOpen((prev) => !prev);
          }}
          className="w-10 border-l border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-100/70 transition shrink-0 cursor-pointer focus:outline-none"
          aria-label={`Toggle ${label}`}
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
            {searchable && (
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
            )}

            <div ref={listRef} className="max-h-64 overflow-y-auto divide-y divide-slate-100">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-5 text-center text-slate-400">
                  {emptyMessage}
                  {query ? ` "${query}"` : ''}
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.id === value;
                  const isHighlighted = idx === highlightedIdx;
                  return (
                    <button
                      key={opt.id || '__all__'}
                      type="button"
                      data-option-idx={idx}
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      onClick={() => handleSelect(opt.id)}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-50 text-emerald-900'
                          : isHighlighted
                          ? 'bg-slate-100 text-slate-900'
                          : 'text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        {opt.code && (
                          <span className="font-mono text-[11px] font-bold text-slate-500 shrink-0">
                            {opt.code}
                          </span>
                        )}
                        <span className={`truncate ${isSelected ? 'font-bold' : 'font-medium'}`}>
                          {opt.label}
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

export const SubLedgerReport: React.FC<SubLedgerReportProps> = ({
  company,
  accounts = [],
  customers,
  vendors,
  employees,
  banks,
  vouchers,
  salesInvoices,
  purchaseInvoices,
  activeFY,
  financialYears = [],
  onSelectFY,
}) => {
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [partyType, setPartyType] = useState<SubLedgerPartyType>('customer');
  const [selectedPartyId, setSelectedPartyId] = useState<string>(customers[0]?.id || '');
  const [startDate, setStartDate] = useState(activeFY?.startDate || '2025-07-01');
  const [endDate, setEndDate] = useState(activeFY?.endDate || '2026-06-30');

  const fromDateInputRef = useRef<HTMLInputElement>(null);
  const toDateInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeFY) {
      setStartDate(activeFY.startDate);
      setEndDate(activeFY.endDate);
    }
  }, [activeFY]);

  useEffect(() => {
    const activeList =
      partyType === 'customer'
        ? customers
        : partyType === 'vendor'
        ? vendors
        : partyType === 'employee'
        ? employees
        : banks;

    if (activeList.length === 0) {
      if (selectedPartyId !== '') setSelectedPartyId('');
      return;
    }
    if (selectedPartyId !== '' && !activeList.some((item) => item.id === selectedPartyId)) {
      setSelectedPartyId(activeList[0].id);
    }
  }, [partyType, customers, vendors, employees, banks, selectedPartyId]);

  const selectableAccounts = useMemo(() => {
    return accounts
      .filter((acc) => !(acc.isSystem && !acc.parentId))
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [accounts]);

  const accountHeadOptions: SplitSelectOption[] = useMemo(() => {
    return [
      {
        id: '',
        label: 'All Accounts Head',
        subtitle: 'Show all control & sub-ledger entries',
      },
      ...selectableAccounts.map((acc) => ({
        id: acc.id,
        code: acc.code,
        label: acc.name,
        badge: acc.type,
      })),
    ];
  }, [selectableAccounts]);

  const subLedgerTypeOptions: SplitSelectOption[] = useMemo(
    () => [
      {
        id: 'customer',
        label: 'Customer',
        subtitle: 'দেনাদার খতিয়ান',
        badge: `${customers.length}`,
      },
      {
        id: 'vendor',
        label: 'Vendor',
        subtitle: 'পাওনাদার খতিয়ান',
        badge: `${vendors.length}`,
      },
      {
        id: 'employee',
        label: 'Employee',
        subtitle: 'Salary Subsidiary',
        badge: `${employees.length}`,
      },
      {
        id: 'bank',
        label: 'Bank Account',
        subtitle: 'ব্যাংক খতিয়ান',
        badge: `${banks.length}`,
      },
    ],
    [customers.length, vendors.length, employees.length, banks.length]
  );

  // Build searchable options for active Sub Ledger Type
  const partyOptions: SplitSelectOption[] = useMemo(() => {
    if (partyType === 'customer') {
      return customers.map((c) => ({
        id: c.id,
        code: c.code,
        label: c.name,
        subtitle: c.district || undefined,
        badge: 'Customer',
      }));
    }
    if (partyType === 'vendor') {
      return vendors.map((v) => ({
        id: v.id,
        code: v.code,
        label: v.name,
        subtitle: v.contactPerson || v.phone || undefined,
        badge: 'Vendor',
      }));
    }
    if (partyType === 'employee') {
      return employees.map((em) => ({
        id: em.id,
        code: em.empId,
        label: em.name,
        subtitle: em.designation || undefined,
        badge: 'Employee',
      }));
    }
    return banks.map((b) => ({
      id: b.id,
      code: b.accountNumber,
      label: b.bankName,
      subtitle: b.branchName || undefined,
      badge: 'Bank',
    }));
  }, [partyType, customers, vendors, employees, banks]);

  const handleAccountHeadChange = (accId: string) => {
    setSelectedAccountId(accId);
    if (!accId) return;

    const acc = accounts.find((a) => a.id === accId);
    if (!acc) return;
    const nameLower = acc.name.toLowerCase();

    const matchedBank = banks.find((b) => b.linkedAccountId === acc.id);
    if (matchedBank || /^112\d/.test(acc.code)) {
      setPartyType('bank');
      if (matchedBank) {
        setSelectedPartyId(matchedBank.id);
      }
      return;
    }

    if (
      acc.code === '1130' ||
      acc.id === 'acc-1130' ||
      nameLower.includes('accounts receivable') ||
      nameLower.includes('trade debtors')
    ) {
      if (partyType !== 'customer') {
        setPartyType('customer');
        setSelectedPartyId(customers[0]?.id || '');
      }
      return;
    }

    if (
      acc.code === '2110' ||
      acc.id === 'acc-2110' ||
      nameLower.includes('accounts payable') ||
      nameLower.includes('trade creditors')
    ) {
      if (partyType !== 'vendor') {
        setPartyType('vendor');
        setSelectedPartyId(vendors[0]?.id || '');
      }
      return;
    }

    if (
      acc.code === '2150' ||
      acc.id === 'acc-2150' ||
      nameLower.includes('salary') ||
      nameLower.includes('salaries')
    ) {
      if (partyType !== 'employee') {
        setPartyType('employee');
        setSelectedPartyId(employees[0]?.id || '');
      }
    }
  };

  const handleSubLedgerTypeChange = (nextTypeRaw: string) => {
    const nextType = nextTypeRaw as SubLedgerPartyType;
    setPartyType(nextType);

    if (nextType === 'customer') setSelectedPartyId(customers[0]?.id || '');
    else if (nextType === 'vendor') setSelectedPartyId(vendors[0]?.id || '');
    else if (nextType === 'employee') setSelectedPartyId(employees[0]?.id || '');
    else if (nextType === 'bank') setSelectedPartyId(banks[0]?.id || '');

    // Clear mismatched control head if user manually switches Sub Ledger Type
    if (selectedAccountId) {
      const acc = accounts.find((a) => a.id === selectedAccountId);
      if (acc) {
        const isAR = acc.code === '1130' || acc.id === 'acc-1130';
        const isAP = acc.code === '2110' || acc.id === 'acc-2110';
        const isSalary = acc.code === '2150' || acc.id === 'acc-2150';
        const isBankAcc =
          banks.some((b) => b.linkedAccountId === acc.id) || /^112\d/.test(acc.code);

        if (
          (nextType !== 'customer' && isAR) ||
          (nextType !== 'vendor' && isAP) ||
          (nextType !== 'employee' && isSalary) ||
          (nextType !== 'bank' && isBankAcc)
        ) {
          setSelectedAccountId('');
        }
      }
    }
  };

  // Resolve active party metadata
  let partyName = '';
  let openingBal = 0;
  let partyLinkedAccountId = '';

  if (partyType === 'customer') {
    const c = customers.find((x) => x.id === selectedPartyId);
    partyName = c ? `${c.code} - ${c.name}` : '';
    openingBal = c?.openingBalance || 0;
    partyLinkedAccountId = c?.linkedAccountId || 'acc-1130';
  } else if (partyType === 'vendor') {
    const v = vendors.find((x) => x.id === selectedPartyId);
    partyName = v ? `${v.code} - ${v.name}` : '';
    openingBal = v?.openingBalance || 0;
    partyLinkedAccountId = v?.linkedAccountId || 'acc-2110';
  } else if (partyType === 'employee') {
    const e = employees.find((x) => x.id === selectedPartyId);
    partyName = e ? `${e.empId} - ${e.name} (${e.designation})` : '';
    openingBal = 0;
    partyLinkedAccountId = 'acc-2150';
  } else {
    const b = banks.find((x) => x.id === selectedPartyId);
    partyName = b ? `${b.bankName} (${b.accountNumber})` : '';
    openingBal = b?.openingBalance || 0;
    partyLinkedAccountId = b?.linkedAccountId || '';
  }

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);

  const subLedger = calculateSubLedger(
    selectedPartyId,
    partyName,
    partyType,
    vouchers,
    salesInvoices,
    purchaseInvoices,
    openingBal,
    startDate,
    endDate,
    {
      accountId: selectedAccountId || undefined,
      partyLinkedAccountId: partyLinkedAccountId || undefined,
    }
  );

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

  const printRef = useRef<HTMLDivElement>(null);

  const handleExportCSV = () => {
    if (!subLedger) return;

    const headers = [
      'SL',
      'Date',
      'Document No',
      'Document Type',
      'Particulars',
      'Debit (BDT)',
      'Credit (BDT)',
      'Running Balance (BDT)',
    ];
    const rows = [
      [`SUB LEDGER STATEMENT: ${partyName || 'N/A'}`],
      [`Accounts Head: ${selectedAccount ? `${selectedAccount.code} - ${selectedAccount.name}` : 'All Accounts Head'}`],
      [`Company: ${company.companyName}`],
      [`Financial Year: ${activeFY?.name || 'FY 2025-2026'}`],
      [`Period: ${startDate} to ${endDate}`],
      [''],
      headers,
      ['', 'Opening Balance', '', '', '', '', '', subLedger.openingBalance.toFixed(2)],
      ...subLedger.rows.map((r, idx) => [
        String(idx + 1),
        r.date,
        r.docNo,
        r.docType,
        `"${r.narration.replace(/"/g, '""')}"`,
        r.debit.toFixed(2),
        r.credit.toFixed(2),
        r.runningBalance.toFixed(2),
      ]),
      [
        '',
        'Total',
        '',
        '',
        '',
        subLedger.totalDebit.toFixed(2),
        subLedger.totalCredit.toFixed(2),
        subLedger.closingBalance.toFixed(2),
      ],
    ];

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      rows.map((e) => (Array.isArray(e) ? e.join(',') : e)).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `SubLedger_${partyType}_${activeFY?.name || 'FY'}_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Sub-Ledger Report Filter Card (Matches Reference Layout) */}
      <div className="no-print bg-white rounded-xl border border-slate-200 shadow-xs">
        {/* Card Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold text-slate-900">Sub-Ledger Report</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Subsidiary ledger statement filtered by Financial Year, Date Range, Accounts Head &amp; Sub Ledger.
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
              fileName={`Sub_Ledger_${partyType}_${partyName || 'Statement'}_${startDate}_to_${endDate}`}
              orientation="portrait"
            />
            <ReportPrintButton
              targetRef={printRef}
              fileName={`Sub_Ledger_${partyType}_${partyName || 'Statement'}_${startDate}_to_${endDate}`}
              orientation="portrait"
              label="Print Report"
            />
          </div>
        </div>

        {/* 2-Row x 3-Column Filter Grid */}
        <div className="p-5 space-y-4">
          {/* Row 1: Financial Year | From date | To date */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Financial Year */}
            <div className="relative h-12 rounded-lg border border-slate-300 bg-white px-3.5 flex flex-col justify-center hover:border-slate-400 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition">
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

            {/* From date */}
            <div
              onClick={() => openDatePicker(fromDateInputRef)}
              className="relative h-12 rounded-lg border border-slate-300 bg-white flex items-stretch overflow-hidden hover:border-slate-400 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition cursor-pointer"
            >
              <div className="flex-1 min-w-0 px-3.5 flex flex-col justify-center">
                <span className="text-[10px] font-medium text-slate-500 leading-tight">
                  From date
                </span>
                <span className="text-xs font-semibold text-slate-900 mt-0.5 tracking-wide">
                  {formatDateDDMMMYY(startDate)}
                </span>
              </div>
              <div className="w-11 border-l border-slate-200 bg-slate-50/70 hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <input
                ref={fromDateInputRef}
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="From date"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>

            {/* To date */}
            <div
              onClick={() => openDatePicker(toDateInputRef)}
              className="relative h-12 rounded-lg border border-slate-300 bg-white flex items-stretch overflow-hidden hover:border-slate-400 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition cursor-pointer"
            >
              <div className="flex-1 min-w-0 px-3.5 flex flex-col justify-center">
                <span className="text-[10px] font-medium text-slate-500 leading-tight">
                  To date
                </span>
                <span className="text-xs font-semibold text-slate-900 mt-0.5 tracking-wide">
                  {formatDateDDMMMYY(endDate)}
                </span>
              </div>
              <div className="w-11 border-l border-slate-200 bg-slate-50/70 hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <input
                ref={toDateInputRef}
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-label="To date"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          </div>

          {/* Row 2: Accounts Head | Sub Ledger Type | Sub Ledger */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <SplitSearchSelect
              label="Accounts Head"
              placeholder="Accounts Head"
              options={accountHeadOptions}
              value={selectedAccountId}
              onChange={handleAccountHeadChange}
              searchPlaceholder="Search account head by name or code..."
              emptyMessage="No account head matching"
              allowClear
            />

            <SplitSearchSelect
              label="Sub Ledger Type"
              placeholder="Sub Ledger Type"
              options={subLedgerTypeOptions}
              value={partyType}
              onChange={handleSubLedgerTypeChange}
              searchable={false}
            />

            <SplitSearchSelect
              label="Sub Ledger"
              placeholder="Sub Ledger"
              options={partyOptions}
              value={selectedPartyId}
              onChange={setSelectedPartyId}
              searchPlaceholder={`Search ${partyType} by name or code...`}
              emptyMessage={`No ${partyType} matching`}
              allowClear
            />
          </div>
        </div>
      </div>

      {/* Printable Paper */}
      <div ref={printRef} className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 print-container">
        <div className="text-center pb-4 mb-4 border-b-2 border-slate-900">
          <h2 className="text-xl font-black uppercase text-slate-950">
            {company.legalName || company.companyName}
          </h2>
          <p className="text-xs text-slate-600">
            {company.address}, {company.city} | BIN: {company.binNumber}
          </p>
          <div className="mt-2 inline-block px-4 py-1 bg-slate-100 rounded text-xs font-bold uppercase tracking-wider text-slate-900 border border-slate-300">
            SUB LEDGER STATEMENT: {partyName || 'Select Sub Ledger'}
          </div>
          <div className="text-[11px] text-slate-600 mt-1.5 font-mono flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span>
              Accounts Head:{' '}
              <span className="font-bold text-slate-900">
                {selectedAccount
                  ? `${selectedAccount.code} - ${selectedAccount.name}`
                  : 'All Accounts Head'}
              </span>
            </span>
            <span>|</span>
            <span>
              Financial Year:{' '}
              <span className="font-bold text-slate-900">
                {activeFY?.name || 'FY 2025-2026'}
              </span>
            </span>
            <span>|</span>
            <span>
              Period: {formatDateBD(startDate)} to {formatDateBD(endDate)}
            </span>
          </div>
        </div>

        {/* Sub Ledger Summary Cards */}
        {subLedger && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 border border-slate-200/90 rounded-xl mb-4 text-xs shadow-2xs">
            <div className="bg-white p-3 rounded-lg border border-slate-200">
              <span className="text-slate-500 font-semibold block text-[11px] uppercase tracking-wider">
                Fiscal Opening:
              </span>
              <span className="font-mono font-bold text-slate-900 text-sm mt-0.5 block">
                {formatBDT(subLedger.openingBalance, {
                  system: company.numberingSystem,
                  symbol: company.currencySymbol,
                })}
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-slate-200">
              <span className="text-slate-500 font-semibold block text-[11px] uppercase tracking-wider">
                Period Total Debit:
              </span>
              <span className="font-mono font-bold text-emerald-700 text-sm mt-0.5 block">
                {formatBDT(subLedger.totalDebit, {
                  system: company.numberingSystem,
                  symbol: company.currencySymbol,
                })}
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-slate-200">
              <span className="text-slate-500 font-semibold block text-[11px] uppercase tracking-wider">
                Period Total Credit:
              </span>
              <span className="font-mono font-bold text-rose-700 text-sm mt-0.5 block">
                {formatBDT(subLedger.totalCredit, {
                  system: company.numberingSystem,
                  symbol: company.currencySymbol,
                })}
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-slate-200">
              <span className="text-slate-500 font-semibold block text-[11px] uppercase tracking-wider">
                Current Closing Due:
              </span>
              <span className="font-mono font-black text-slate-950 text-sm mt-0.5 block">
                {formatBDT(subLedger.closingBalance, {
                  system: company.numberingSystem,
                  symbol: company.currencySymbol,
                })}
              </span>
            </div>
          </div>
        )}

        {/* Transaction Table */}
        <table className="w-full text-left text-xs border-collapse border border-slate-300">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-800 uppercase tracking-wider">
              <th className="py-2.5 px-2.5 border-r border-slate-300 w-12 text-center">SL</th>
              <th className="py-2.5 px-3 border-r border-slate-300 w-24">Date</th>
              <th className="py-2.5 px-3 border-r border-slate-300 w-28">Doc #</th>
              <th className="py-2.5 px-3 border-r border-slate-300 w-24 text-center">Type</th>
              <th className="py-2.5 px-3 border-r border-slate-300">Description / Particulars</th>
              <th className="py-2.5 px-3 border-r border-slate-300 text-right w-28">Debit (Dr) ৳</th>
              <th className="py-2.5 px-3 border-r border-slate-300 text-right w-28">Credit (Cr) ৳</th>
              <th className="py-2.5 px-3 text-right w-32">Balance ৳</th>
            </tr>
          </thead>
          <tbody
            key={`${partyType}-${selectedPartyId}-${selectedAccountId}-${startDate}-${endDate}`}
            className="divide-y divide-slate-200"
          >
            {/* Opening Balance Row */}
            {subLedger && (() => {
              const isLiabilityParty = partyType === 'vendor' || partyType === 'employee';
              const obDebit = isLiabilityParty
                ? subLedger.openingBalance < 0
                  ? Math.abs(subLedger.openingBalance)
                  : 0
                : subLedger.openingBalance > 0
                ? subLedger.openingBalance
                : 0;
              const obCredit = isLiabilityParty
                ? subLedger.openingBalance > 0
                  ? subLedger.openingBalance
                  : 0
                : subLedger.openingBalance < 0
                ? Math.abs(subLedger.openingBalance)
                : 0;

              return (
                <tr className="bg-slate-50 font-bold">
                  <td className="py-2.5 px-2.5 border-r border-slate-200 font-mono text-slate-400 text-center">
                    -
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 font-mono text-slate-500">
                    {formatDateBD(startDate)}
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 font-mono text-slate-500 text-center">
                    -
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 uppercase text-[10px] text-slate-600 text-center">
                    OB
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 text-slate-700 italic">
                    Opening Balance as of Period Start ({formatDateBD(startDate)})
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 text-right font-mono font-bold text-emerald-800">
                    {obDebit > 0
                      ? formatBDT(obDebit, {
                          showSymbol: false,
                          system: company.numberingSystem,
                        })
                      : '-'}
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 text-right font-mono font-bold text-rose-800">
                    {obCredit > 0
                      ? formatBDT(obCredit, {
                          showSymbol: false,
                          system: company.numberingSystem,
                        })
                      : '-'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                    {formatBDT(subLedger.openingBalance, {
                      showSymbol: false,
                      system: company.numberingSystem,
                    })}
                  </td>
                </tr>
              );
            })()}

            {/* Event Rows */}
            {!selectedPartyId ? (
              <tr>
                <td colSpan={8} className="py-6 text-center text-slate-400 italic">
                  Please select a Sub Ledger item above to view its transaction statement.
                </td>
              </tr>
            ) : subLedger && subLedger.rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-6 text-center text-slate-400 italic">
                  No transactions recorded for this Sub Ledger in the selected financial year period.
                </td>
              </tr>
            ) : (
              subLedger?.rows.map((r, idx) => (
                <tr key={`${r.id}-${idx}`} className="hover:bg-slate-50/70 transition">
                  <td className="py-2 px-2.5 border-r border-slate-200 font-mono font-bold text-slate-500 text-center">
                    {idx + 1}
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200 font-mono text-slate-600 whitespace-nowrap">
                    {formatDateBD(r.date)}
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200 font-mono font-bold text-slate-900">
                    {r.docNo}
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200 font-bold uppercase text-[10px] text-center text-slate-600">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono">
                      {r.docType}
                    </span>
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200 text-slate-900 font-medium">
                    {r.narration}
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200 text-right font-mono font-bold text-emerald-800">
                    {r.debit > 0
                      ? formatBDT(r.debit, {
                          showSymbol: false,
                          system: company.numberingSystem,
                        })
                      : '-'}
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200 text-right font-mono font-bold text-rose-800">
                    {r.credit > 0
                      ? formatBDT(r.credit, {
                          showSymbol: false,
                          system: company.numberingSystem,
                        })
                      : '-'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-bold text-slate-950">
                    {formatBDT(r.runningBalance, {
                      showSymbol: false,
                      system: company.numberingSystem,
                    })}
                  </td>
                </tr>
              ))
            )}

            {/* Total Summary Row with Accounting Double Line */}
            {subLedger && (
              <tr className="bg-slate-100 font-black border-t-2 border-b-4 border-double border-slate-900 text-xs">
                <td
                  colSpan={5}
                  className="py-3 px-3 border-r border-slate-300 text-right uppercase text-slate-950 font-bold"
                >
                  Period Total Activity &amp; Closing:
                </td>
                <td className="py-3 px-3 border-r border-slate-300 text-right font-mono text-emerald-950 font-black">
                  {formatBDT(subLedger.totalDebit, {
                    symbol: company.currencySymbol,
                    system: company.numberingSystem,
                  })}
                </td>
                <td className="py-3 px-3 border-r border-slate-300 text-right font-mono text-rose-950 font-black">
                  {formatBDT(subLedger.totalCredit, {
                    symbol: company.currencySymbol,
                    system: company.numberingSystem,
                  })}
                </td>
                <td className="py-3 px-3 text-right font-mono text-slate-950 font-black">
                  {formatBDT(subLedger.closingBalance, {
                    symbol: company.currencySymbol,
                    system: company.numberingSystem,
                  })}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
