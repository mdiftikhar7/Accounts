import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ArrowDownLeft, Download, Search, X, Filter, Calendar, ChevronDown } from 'lucide-react';
import { Customer, SalesInvoice, CompanyProfile, FinancialYear, Voucher, MoneyReceipt } from '../../types';
import { calculateReceivableAging } from '../../utils/accountingEngine';
import { formatBDT, formatDateBD, getLocalDateISO } from '../../utils/formatters';
import { PdfDownloadButton } from '../PdfDownloadButton';
import { ReportPrintButton } from '../ReportPrintButton';

interface ReceivableSummaryProps {
  company: CompanyProfile;
  customers: Customer[];
  salesInvoices: SalesInvoice[];
  vouchers?: Voucher[];
  moneyReceipts?: MoneyReceipt[];
  activeFY?: FinancialYear;
  financialYears?: FinancialYear[];
  onSelectFY?: (id: string) => void;
}

type AgingBracketFilter = 'all' | 'due_only' | 'current_30' | 'days_31_60' | 'days_61_90' | 'overdue_90';
type SortOption = 'due_desc' | 'due_asc' | 'name_asc' | 'overdue_desc';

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

export const ReceivableSummary: React.FC<ReceivableSummaryProps> = ({
  company,
  customers,
  salesInvoices,
  vouchers = [],
  moneyReceipts = [],
  activeFY,
  financialYears = [],
  onSelectFY,
}) => {
  const getDefaultAsOfDate = (fy?: FinancialYear) => {
    const today = getLocalDateISO();
    if (!fy) return today;
    if (fy.isCurrent) {
      return today >= fy.startDate ? today : fy.startDate;
    }
    if (today >= fy.startDate && today <= fy.endDate) return today;
    if (today < fy.startDate) return fy.startDate;
    return fy.endDate;
  };

  const [startDate, setStartDate] = useState(activeFY?.startDate || '2025-07-01');
  const [endDate, setEndDate] = useState(() => getDefaultAsOfDate(activeFY));
  const asOfDate = endDate;
  const [fyFilterOnly, setFyFilterOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [bracketFilter, setBracketFilter] = useState<AgingBracketFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('due_desc');

  const fromDateInputRef = useRef<HTMLInputElement>(null);
  const toDateInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeFY) {
      setStartDate(activeFY.startDate);
    }
    setEndDate(getDefaultAsOfDate(activeFY));
  }, [activeFY]);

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

  const filteredInvoices = fyFilterOnly
    ? salesInvoices.filter((i) => i.date >= startDate && i.date <= endDate)
    : salesInvoices;

  const filteredVouchers = fyFilterOnly
    ? vouchers.filter((v) => v.date >= startDate && v.date <= endDate)
    : vouchers;

  const filteredReceipts = fyFilterOnly
    ? moneyReceipts.filter((mr) => mr.date >= startDate && mr.date <= endDate)
    : moneyReceipts;

  const rawAgingData = useMemo(
    () => calculateReceivableAging(customers, filteredInvoices, asOfDate, filteredVouchers, filteredReceipts),
    [customers, filteredInvoices, asOfDate, filteredVouchers, filteredReceipts]
  );

  const agingData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const customerMap = new Map(customers.map((c) => [c.id, c]));

    const filtered = rawAgingData.filter((row) => {
      if (bracketFilter === 'due_only' && row.totalDue <= 0) return false;
      if (bracketFilter === 'current_30' && row.current0_30 <= 0) return false;
      if (bracketFilter === 'days_31_60' && row.days31_60 <= 0) return false;
      if (bracketFilter === 'days_61_90' && row.days61_90 <= 0) return false;
      if (bracketFilter === 'overdue_90' && row.days90Plus <= 0) return false;

      if (!q) return true;

      const cust = customerMap.get(row.partyId);
      const matchingInvoices = filteredInvoices.some(
        (inv) =>
          inv.customerId === row.partyId &&
          (inv.invoiceNo?.toLowerCase().includes(q) || inv.challanNo?.toLowerCase().includes(q))
      );

      return (
        row.partyName.toLowerCase().includes(q) ||
        row.phone.toLowerCase().includes(q) ||
        (row.district && row.district.toLowerCase().includes(q)) ||
        (cust?.code && cust.code.toLowerCase().includes(q)) ||
        (cust?.companyName && cust.companyName.toLowerCase().includes(q)) ||
        (cust?.contactPerson && cust.contactPerson.toLowerCase().includes(q)) ||
        (cust?.binNumber && cust.binNumber.toLowerCase().includes(q)) ||
        (cust?.email && cust.email.toLowerCase().includes(q)) ||
        matchingInvoices
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'due_desc') return b.totalDue - a.totalDue;
      if (sortBy === 'due_asc') return a.totalDue - b.totalDue;
      if (sortBy === 'overdue_desc') return b.days90Plus - a.days90Plus;
      return a.partyName.localeCompare(b.partyName);
    });
  }, [rawAgingData, customers, filteredInvoices, searchQuery, bracketFilter, sortBy]);

  const totalBilledAll = agingData.reduce((s, a) => s + (a.totalBilled || 0), 0);
  const totalReceivedAll = agingData.reduce((s, a) => s + (a.totalSettled || 0), 0);
  const total0_30 = agingData.reduce((s, a) => s + a.current0_30, 0);
  const total31_60 = agingData.reduce((s, a) => s + a.days31_60, 0);
  const total61_90 = agingData.reduce((s, a) => s + a.days61_90, 0);
  const total90Plus = agingData.reduce((s, a) => s + a.days90Plus, 0);
  const grandTotalDue = agingData.reduce((s, a) => s + a.totalDue, 0);

  const hasActiveFilter = searchQuery.trim().length > 0 || bracketFilter !== 'all';

  const printRef = useRef<HTMLDivElement>(null);

  const handleExportCSV = () => {
    const headers = ['Code', 'Customer Name', 'Phone', 'District', 'Credit Days', 'Total Billed (BDT)', 'Received (BDT)', '0-30 Days', '31-60 Days', '61-90 Days', '90+ Days', 'Net Due (BDT)'];
    const rows = [
      [`ACCOUNTS RECEIVABLE AGING SUMMARY (দেনাদার বয়স ভিত্তিক সারাংশ)`],
      [`Company: ${company.companyName}`],
      [`Financial Year: ${activeFY?.name || 'FY 2025-2026'} (${activeFY?.startDate || '2025-07-01'} to ${activeFY?.endDate || '2026-06-30'})`],
      [`As of Date: ${asOfDate}`],
      [''],
      headers,
      ...agingData.map((r) => [
        r.partyCode || '',
        `"${r.partyName.replace(/"/g, '""')}"`,
        r.phone,
        r.district || '',
        r.creditDays ?? '',
        (r.totalBilled || 0).toFixed(2),
        (r.totalSettled || 0).toFixed(2),
        r.current0_30.toFixed(2),
        r.days31_60.toFixed(2),
        r.days61_90.toFixed(2),
        r.days90Plus.toFixed(2),
        r.totalDue.toFixed(2),
      ]),
      ['Total', '', '', '', '', totalBilledAll.toFixed(2), totalReceivedAll.toFixed(2), total0_30.toFixed(2), total31_60.toFixed(2), total61_90.toFixed(2), total90Plus.toFixed(2), grandTotalDue.toFixed(2)]
    ];

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map(e => Array.isArray(e) ? e.join(',') : e).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Receivable_Aging_${activeFY?.name || 'FY'}_${asOfDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      {/* Control Bar & Inline Filter Head */}
      <div className="no-print bg-white rounded-xl border border-slate-200 shadow-xs">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <ArrowDownLeft className="w-5 h-5 text-blue-600 shrink-0" />
              <span className="truncate">Accounts Receivable Aging Summary (দেনাদার বয়স ভিত্তিক সারাংশ)</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Customer-wise billed, received, and overdue aging breakdown as of {formatDateBD(asOfDate)}.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-nowrap">
            <button
              type="button"
              onClick={handleExportCSV}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Export CSV</span>
            </button>
            <PdfDownloadButton
              targetRef={printRef}
              fileName={`Receivable_Aging_${activeFY?.name || 'FY'}_${asOfDate}`}
              orientation="landscape"
            />
            <ReportPrintButton
              targetRef={printRef}
              fileName={`Receivable_Aging_${activeFY?.name || 'FY'}_${asOfDate}`}
              orientation="landscape"
              label="Print Report"
              className="h-9 inline-flex items-center space-x-1.5 px-3.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white rounded-lg text-xs font-bold transition shadow-xs whitespace-nowrap cursor-pointer shrink-0"
            />
          </div>
        </div>

        {/* Filter Row matching reference layout: Financial Year | From Date | To Date */}
        <div className="px-6 py-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
            {/* Financial Year */}
            <div className="flex items-center gap-3 min-w-0">
              <label className="text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0">
                Financial Year
              </label>
              <div className="relative flex-1 min-w-0 h-11 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition flex items-center">
                <select
                  value={activeFY?.id || ''}
                  onChange={(e) => onSelectFY?.(e.target.value)}
                  className="w-full h-full appearance-none bg-transparent text-xs font-semibold text-slate-900 pl-3.5 pr-9 focus:outline-none cursor-pointer truncate"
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
            </div>

            {/* From Date */}
            <div className="flex items-center gap-3 min-w-0">
              <label className="text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0">
                From Date
              </label>
              <div
                onClick={() => openDatePicker(fromDateInputRef)}
                className="relative flex-1 min-w-0 h-11 rounded-lg border border-slate-300 bg-white flex items-stretch overflow-hidden hover:border-slate-400 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition cursor-pointer"
              >
                <div className="flex-1 min-w-0 px-3.5 flex items-center">
                  <span className="text-xs font-semibold text-slate-900 tracking-wide truncate">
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
                  aria-label="From Date"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
            </div>

            {/* To Date */}
            <div className="flex items-center gap-3 min-w-0">
              <label className="text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0">
                To Date
              </label>
              <div
                onClick={() => openDatePicker(toDateInputRef)}
                className="relative flex-1 min-w-0 h-11 rounded-lg border border-slate-300 bg-white flex items-stretch overflow-hidden hover:border-slate-400 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition cursor-pointer"
              >
                <div className="flex-1 min-w-0 px-3.5 flex items-center">
                  <span className="text-xs font-semibold text-slate-900 tracking-wide truncate">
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
                  aria-label="To Date"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Scope Toggle & Search Engine */}
      <div className="no-print bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <span className="text-xs font-bold text-slate-700">
            Receivable Scope:
          </span>
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setFyFilterOnly(false)}
              className={`h-8 px-3 rounded-md text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                !fyFilterOnly
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Cumulative Balances (As of Date)
            </button>
            <button
              type="button"
              onClick={() => setFyFilterOnly(true)}
              className={`h-8 px-3 rounded-md text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                fyFilterOnly
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Active FY Only ({activeFY?.name || 'FY 2025-2026'})
            </button>
          </div>
        </div>

        {/* Search & Filter Row */}
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customer by name, code, phone, district, BIN, or invoice no..."
              className="h-9 w-full text-xs pl-9 pr-9 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="h-9 inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5">
              <Filter className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <select
                value={bracketFilter}
                onChange={(e) => setBracketFilter(e.target.value as AgingBracketFilter)}
                className="text-xs font-semibold text-slate-700 bg-transparent focus:outline-none cursor-pointer"
                aria-label="Filter by aging bracket"
              >
                <option value="all">All Customers</option>
                <option value="due_only">With Due Balance (&gt; 0)</option>
                <option value="current_30">0-30 Days (Current)</option>
                <option value="days_31_60">31-60 Days</option>
                <option value="days_61_90">61-90 Days</option>
                <option value="overdue_90">90+ Days (Overdue)</option>
              </select>
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-9 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              aria-label="Sort receivable summary"
            >
              <option value="due_desc">Highest Due First</option>
              <option value="overdue_desc">Highest 90+ Overdue First</option>
              <option value="due_asc">Lowest Due First</option>
              <option value="name_asc">Customer Name (A-Z)</option>
            </select>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setBracketFilter('all');
                }}
                className="h-9 px-3 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition whitespace-nowrap cursor-pointer"
              >
                Reset
              </button>
            )}

            <span className="h-9 inline-flex items-center text-xs font-medium text-slate-600 bg-slate-100 px-3 rounded-lg whitespace-nowrap tabular-nums">
              {agingData.length} of {rawAgingData.length} customers
            </span>
          </div>
        </div>
      </div>

      {/* Balance Summary Cards (3 Columns) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs min-w-0">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Billed (Opening + Sales)</div>
          <div className="text-xl font-black text-slate-800 font-mono mt-1.5 tabular-nums whitespace-nowrap">
            {formatBDT(totalBilledAll, { system: company.numberingSystem, symbol: company.currencySymbol })}
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-teal-200 shadow-2xs min-w-0">
          <div className="text-[11px] font-bold text-teal-700 uppercase tracking-wider">Received Amount</div>
          <div className="text-xl font-black text-teal-800 font-mono mt-1.5 tabular-nums whitespace-nowrap">
            {formatBDT(totalReceivedAll, { system: company.numberingSystem, symbol: company.currencySymbol })}
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-2xs min-w-0">
          <div className="text-[11px] font-bold text-blue-700 uppercase tracking-wider">Net Receivables (Due)</div>
          <div className="text-xl font-black text-slate-950 font-mono mt-1.5 tabular-nums whitespace-nowrap">
            {formatBDT(grandTotalDue, { system: company.numberingSystem, symbol: company.currencySymbol, parenthesesForNegative: true })}
          </div>
        </div>
      </div>

      {/* Aging Brackets Strip (4 Columns) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs min-w-0">
          <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">0–30 Days (Current)</div>
          <div className="text-lg font-black text-emerald-800 font-mono mt-1 tabular-nums whitespace-nowrap">
            {formatBDT(total0_30, { system: company.numberingSystem, symbol: company.currencySymbol })}
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs min-w-0">
          <div className="text-[11px] font-bold text-blue-700 uppercase tracking-wider">31–60 Days</div>
          <div className="text-lg font-black text-blue-800 font-mono mt-1 tabular-nums whitespace-nowrap">
            {formatBDT(total31_60, { system: company.numberingSystem, symbol: company.currencySymbol })}
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs min-w-0">
          <div className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">61–90 Days</div>
          <div className="text-lg font-black text-amber-800 font-mono mt-1 tabular-nums whitespace-nowrap">
            {formatBDT(total61_90, { system: company.numberingSystem, symbol: company.currencySymbol })}
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs min-w-0">
          <div className="text-[11px] font-bold text-rose-700 uppercase tracking-wider">90+ Days (Overdue)</div>
          <div className="text-lg font-black text-rose-800 font-mono mt-1 tabular-nums whitespace-nowrap">
            {formatBDT(total90Plus, { system: company.numberingSystem, symbol: company.currencySymbol })}
          </div>
        </div>
      </div>

      {/* Printable Sheet */}
      <div ref={printRef} className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 sm:p-6 print-container">
        <div className="text-center pb-4 mb-4 border-b-2 border-slate-900">
          <h2 className="text-xl font-black uppercase text-slate-950">{company.legalName || company.companyName}</h2>
          <p className="text-xs text-slate-600">{company.address}, {company.city} | BIN: {company.binNumber}</p>
          <div className="mt-2 inline-block px-4 py-1 bg-slate-100 rounded text-xs font-bold uppercase tracking-wider text-slate-900 border border-slate-300">
            ACCOUNTS RECEIVABLE AGING STATEMENT
          </div>
          <div className="text-[11px] text-slate-600 mt-1.5 font-mono">
            Financial Year: <span className="font-bold text-slate-900">{activeFY?.name || 'FY 2025-2026'}</span> · As of: {formatDateBD(asOfDate)} · Scope: {fyFilterOnly ? 'Active FY Only' : 'All Cumulative Balances'}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1020px] text-left text-xs border-collapse border border-slate-300">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-800 uppercase tracking-wider">
                <th className="py-3 px-3 border-r border-slate-300 min-w-[230px] text-left align-middle whitespace-nowrap">
                  Customer Details
                </th>
                <th className="py-3 px-3 border-r border-slate-300 min-w-[115px] text-right align-middle whitespace-nowrap">
                  Total Billed ৳
                </th>
                <th className="py-3 px-3 border-r border-slate-300 min-w-[115px] text-right align-middle whitespace-nowrap">
                  Received ৳
                </th>
                <th className="py-3 px-3 border-r border-slate-300 min-w-[105px] text-right align-middle whitespace-nowrap">
                  0-30 Days ৳
                </th>
                <th className="py-3 px-3 border-r border-slate-300 min-w-[105px] text-right align-middle whitespace-nowrap">
                  31-60 Days ৳
                </th>
                <th className="py-3 px-3 border-r border-slate-300 min-w-[105px] text-right align-middle whitespace-nowrap">
                  61-90 Days ৳
                </th>
                <th className="py-3 px-3 border-r border-slate-300 min-w-[105px] text-right align-middle whitespace-nowrap">
                  90+ Days ৳
                </th>
                <th className="py-3 px-3 min-w-[130px] text-right align-middle whitespace-nowrap">
                  Net Due ৳
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {agingData.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 italic">
                    {hasActiveFilter
                      ? 'No matching customers found for your current search or filter criteria.'
                      : 'No receivable balances found as of this date.'}
                  </td>
                </tr>
              ) : (
                agingData.map((row) => (
                  <tr key={row.partyId} className="hover:bg-slate-50/70 transition">
                    <td className="py-2.5 px-3 border-r border-slate-200 align-middle">
                      <div className="font-bold text-slate-900 leading-snug">{row.partyName}</div>
                      <div className="text-[11px] font-normal text-slate-500 font-mono mt-0.5 flex flex-wrap items-center gap-x-1.5">
                        {row.partyCode && <span>{row.partyCode}</span>}
                        {row.partyCode && (row.district || row.phone) && <span aria-hidden="true">·</span>}
                        {row.district && <span>{row.district}</span>}
                        {row.district && row.phone && <span aria-hidden="true">·</span>}
                        {row.phone && <span>{row.phone}</span>}
                        {typeof row.creditDays === 'number' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Credit: {row.creditDays}d</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200 text-right font-mono text-slate-700 font-medium tabular-nums whitespace-nowrap align-middle">
                      {(row.totalBilled || 0) > 0 ? formatBDT(row.totalBilled || 0, { showSymbol: false, system: company.numberingSystem }) : '-'}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200 text-right font-mono text-teal-700 font-semibold tabular-nums whitespace-nowrap align-middle">
                      {(row.totalSettled || 0) > 0 ? formatBDT(row.totalSettled || 0, { showSymbol: false, system: company.numberingSystem }) : '-'}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200 text-right font-mono text-emerald-800 font-medium tabular-nums whitespace-nowrap align-middle">
                      {row.current0_30 > 0 ? formatBDT(row.current0_30, { showSymbol: false, system: company.numberingSystem }) : '-'}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200 text-right font-mono text-blue-800 font-medium tabular-nums whitespace-nowrap align-middle">
                      {row.days31_60 > 0 ? formatBDT(row.days31_60, { showSymbol: false, system: company.numberingSystem }) : '-'}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200 text-right font-mono text-amber-800 font-medium tabular-nums whitespace-nowrap align-middle">
                      {row.days61_90 > 0 ? formatBDT(row.days61_90, { showSymbol: false, system: company.numberingSystem }) : '-'}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200 text-right font-mono font-bold text-rose-700 tabular-nums whitespace-nowrap align-middle">
                      {row.days90Plus > 0 ? formatBDT(row.days90Plus, { showSymbol: false, system: company.numberingSystem }) : '-'}
                    </td>
                    <td className={`py-2.5 px-3 text-right font-mono font-black tabular-nums whitespace-nowrap align-middle ${
                      row.totalDue < 0 ? 'text-teal-700' : 'text-slate-950'
                    }`}>
                      {formatBDT(row.totalDue, { symbol: company.currencySymbol, system: company.numberingSystem, parenthesesForNegative: true })}
                    </td>
                  </tr>
                ))
              )}

              {/* Total Row with Accounting Double Line */}
              <tr className="bg-slate-100 font-black border-t-2 border-b-4 border-double border-slate-900">
                <td className="py-3 px-3 border-r border-slate-300 text-right uppercase text-slate-950 font-bold whitespace-nowrap align-middle">
                  Total Receivables:
                </td>
                <td className="py-3 px-3 border-r border-slate-300 text-right font-mono text-slate-800 font-black tabular-nums whitespace-nowrap align-middle">
                  {formatBDT(totalBilledAll, { showSymbol: false, system: company.numberingSystem })}
                </td>
                <td className="py-3 px-3 border-r border-slate-300 text-right font-mono text-teal-900 font-black tabular-nums whitespace-nowrap align-middle">
                  {formatBDT(totalReceivedAll, { showSymbol: false, system: company.numberingSystem })}
                </td>
                <td className="py-3 px-3 border-r border-slate-300 text-right font-mono text-emerald-950 font-black tabular-nums whitespace-nowrap align-middle">
                  {formatBDT(total0_30, { showSymbol: false, system: company.numberingSystem })}
                </td>
                <td className="py-3 px-3 border-r border-slate-300 text-right font-mono text-blue-950 font-black tabular-nums whitespace-nowrap align-middle">
                  {formatBDT(total31_60, { showSymbol: false, system: company.numberingSystem })}
                </td>
                <td className="py-3 px-3 border-r border-slate-300 text-right font-mono text-amber-950 font-black tabular-nums whitespace-nowrap align-middle">
                  {formatBDT(total61_90, { showSymbol: false, system: company.numberingSystem })}
                </td>
                <td className="py-3 px-3 border-r border-slate-300 text-right font-mono text-rose-950 font-black tabular-nums whitespace-nowrap align-middle">
                  {formatBDT(total90Plus, { showSymbol: false, system: company.numberingSystem })}
                </td>
                <td className="py-3 px-3 text-right font-mono text-slate-950 font-black tabular-nums whitespace-nowrap align-middle">
                  {formatBDT(grandTotalDue, { symbol: company.currencySymbol, system: company.numberingSystem, parenthesesForNegative: true })}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
