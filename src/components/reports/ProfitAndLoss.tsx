import React, { useState, useEffect, useRef } from 'react';
import { TrendingUp, Download, Calendar, ChevronDown } from 'lucide-react';
import { AccountHead, Voucher, CompanyProfile, FinancialYear } from '../../types';
import { calculateProfitAndLoss } from '../../utils/accountingEngine';
import { formatBDT, formatDateBD } from '../../utils/formatters';
import { PdfDownloadButton } from '../PdfDownloadButton';
import { ReportPrintButton } from '../ReportPrintButton';

interface ProfitAndLossProps {
  company: CompanyProfile;
  accounts: AccountHead[];
  vouchers: Voucher[];
  activeFY: FinancialYear | undefined;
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

export const ProfitAndLoss: React.FC<ProfitAndLossProps> = ({
  company,
  accounts,
  vouchers,
  activeFY,
  financialYears = [],
  onSelectFY,
}) => {
  const [startDate, setStartDate] = useState(activeFY?.startDate || '2025-07-01');
  const [endDate, setEndDate] = useState(activeFY?.endDate || '2026-06-30');

  const fromDateInputRef = useRef<HTMLInputElement>(null);
  const toDateInputRef = useRef<HTMLInputElement>(null);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeFY) {
      setStartDate(activeFY.startDate);
      setEndDate(activeFY.endDate);
    }
  }, [activeFY]);

  const pnl = calculateProfitAndLoss(accounts, vouchers, startDate, endDate);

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
    const rows = [
      ['PROFIT & LOSS STATEMENT (INCOME STATEMENT)'],
      [`Company: ${company.companyName}`],
      [`Financial Year: ${activeFY?.name || 'FY 2025-2026'}`],
      [`Period: ${startDate} to ${endDate}`],
      [''],
      ['Particulars', 'Amount (BDT)'],
      ['1. REVENUE FROM OPERATIONS'],
      ...pnl.operatingRevenue.map(r => [`  ${r.code} - ${r.name}`, r.amount.toFixed(2)]),
      ['Total Revenue', pnl.totalRevenue.toFixed(2)],
      [''],
      ['2. COST OF GOODS SOLD (COGS)'],
      ...pnl.costOfGoodsSold.map(c => [`  ${c.code} - ${c.name}`, c.amount.toFixed(2)]),
      ['Total Cost of Goods Sold', pnl.totalCOGS.toFixed(2)],
      [''],
      ['GROSS PROFIT', pnl.grossProfit.toFixed(2)],
      [''],
      ['3. OPERATING & ADMINISTRATIVE EXPENSES'],
      ...pnl.operatingExpenses.map(o => [`  ${o.code} - ${o.name}`, o.amount.toFixed(2)]),
      ['Total Operating Expenses', pnl.totalOperatingExpenses.toFixed(2)],
      [''],
      ['OPERATING PROFIT', pnl.operatingProfit.toFixed(2)],
      [''],
      ['4. FINANCIAL EXPENSES & CHARGES'],
      ...pnl.financialExpenses.map(f => [`  ${f.code} - ${f.name}`, f.amount.toFixed(2)]),
      ['Total Financial Expenses', pnl.totalFinancialExpenses.toFixed(2)],
      [''],
      ['NET PROFIT / (LOSS) BEFORE TAX', pnl.netProfit.toFixed(2)]
    ];

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map(e => Array.isArray(e) ? e.join(',') : e).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `PNL_Statement_${activeFY?.name || 'FY'}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Control Bar & Inline Filter Head */}
      <div className="no-print bg-white rounded-xl border border-slate-200 shadow-xs">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold text-slate-900 flex items-center">
              <TrendingUp className="w-5 h-5 text-emerald-600 mr-2 shrink-0" />
              <span className="truncate">Profit &amp; Loss Statement (লাভ-ক্ষতি বা বিষদ আয় বিবরণী)</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Revenue, direct cost of sales, operating expenditures, and bottom-line net profit scoped to the active Financial Year.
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
              fileName={`Profit_and_Loss_${activeFY?.name || 'FY'}_${startDate}_to_${endDate}`}
              orientation="portrait"
            />
            <ReportPrintButton
              targetRef={printRef}
              fileName={`Profit_and_Loss_${activeFY?.name || 'FY'}_${startDate}_to_${endDate}`}
              orientation="portrait"
              label="Print Statement"
            />
          </div>
        </div>

        {/* Filter Row matching reference layout: Financial Year | From Date | To Date */}
        <div className="px-6 py-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
            {/* Financial Year */}
            <div className="flex items-center gap-3">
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
            <div className="flex items-center gap-3">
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
            <div className="flex items-center gap-3">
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

      {/* Metric Highlights Strip */}
      <div className="no-print grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Revenue</div>
          <div className="text-lg font-black font-mono text-emerald-700 mt-1">
            {formatBDT(pnl.totalRevenue, { symbol: company.currencySymbol, system: company.numberingSystem })}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Gross Profit (A - B)</div>
          <div className="text-lg font-black font-mono text-teal-700 mt-1">
            {formatBDT(pnl.grossProfit, { symbol: company.currencySymbol, system: company.numberingSystem })}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Operating Expenses</div>
          <div className="text-lg font-black font-mono text-slate-700 mt-1">
            {formatBDT(pnl.totalOperatingExpenses, { symbol: company.currencySymbol, system: company.numberingSystem })}
          </div>
        </div>

        <div className={`p-4 rounded-xl border shadow-2xs ${
          pnl.netProfit >= 0
            ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950'
            : 'bg-rose-50/90 border-rose-300 text-rose-950'
        }`}>
          <div className="text-[11px] font-bold uppercase tracking-wider">
            {pnl.netProfit >= 0 ? 'Net Profit Before Tax' : 'Net Loss Before Tax'}
          </div>
          <div className="text-lg font-black font-mono mt-1">
            {formatBDT(pnl.netProfit, { symbol: company.currencySymbol, system: company.numberingSystem })}
          </div>
        </div>
      </div>

      {/* Printable Sheet */}
      <div ref={printRef} className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 sm:p-8 print-container max-w-4xl mx-auto">
        <div className="text-center pb-4 mb-6 border-b-2 border-slate-900">
          <h2 className="text-xl font-black uppercase text-slate-950">{company.legalName || company.companyName}</h2>
          <p className="text-xs text-slate-600">{company.address}, {company.city} | BIN: {company.binNumber}</p>
          <div className="mt-2 inline-block px-4 py-1 bg-slate-100 rounded text-xs font-bold uppercase tracking-wider text-slate-900 border border-slate-300">
            STATEMENT OF PROFIT OR LOSS &amp; OTHER COMPREHENSIVE INCOME
          </div>
          <div className="text-[11px] text-slate-600 mt-1 font-mono">
            Financial Year: <span className="font-bold text-slate-900">{activeFY?.name || 'FY 2025-2026'}</span> | Period: {formatDateBD(startDate)} to {formatDateBD(endDate)}
          </div>
        </div>

        <div className="space-y-6 text-xs">
          {/* 1. Operating Revenue */}
          <div>
            <div className="bg-slate-100 p-2.5 rounded-lg border border-slate-300 font-bold uppercase text-slate-900 tracking-wider text-sm flex justify-between items-center">
              <span>Revenue from Operations (পরিচালন আয়)</span>
              <span className="font-mono text-xs text-slate-600">৳ Amount</span>
            </div>
            <div className="divide-y divide-slate-100 mt-2 pl-3">
              {pnl.operatingRevenue.length === 0 ? (
                <div className="py-2 text-slate-400 italic">No revenue recorded in this period.</div>
              ) : (
                pnl.operatingRevenue.map((r) => (
                  <div key={r.code} className="py-2 flex justify-between items-center hover:bg-slate-50/70 transition">
                    <span className="font-mono text-slate-800">
                      <span className="font-bold text-slate-500 mr-2">{r.code}</span>
                      {r.name}
                    </span>
                    <span className="font-mono font-bold text-emerald-800 text-sm">
                      {formatBDT(r.amount, { showSymbol: false, system: company.numberingSystem })}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="flex justify-between font-bold text-slate-900 border-t-2 border-slate-300 pt-2 mt-2 pl-3">
              <span className="uppercase text-slate-800 font-extrabold">Total Revenue (A):</span>
              <span className="font-mono font-black text-emerald-800 text-sm">
                {formatBDT(pnl.totalRevenue, { symbol: company.currencySymbol, system: company.numberingSystem })}
              </span>
            </div>
          </div>

          {/* 2. COGS */}
          <div>
            <div className="bg-slate-100 p-2.5 rounded-lg border border-slate-300 font-bold uppercase text-slate-900 tracking-wider text-sm flex justify-between items-center">
              <span>Cost of Goods Sold (বিক্রিত পণ্যের ব্যয়)</span>
              <span className="font-mono text-xs text-slate-600">৳ Amount</span>
            </div>
            <div className="divide-y divide-slate-100 mt-2 pl-3">
              {pnl.costOfGoodsSold.length === 0 ? (
                <div className="py-2 text-slate-400 italic">No direct cost / COGS recorded.</div>
              ) : (
                pnl.costOfGoodsSold.map((c) => (
                  <div key={c.code} className="py-2 flex justify-between items-center hover:bg-slate-50/70 transition">
                    <span className="font-mono text-slate-800">
                      <span className="font-bold text-slate-500 mr-2">{c.code}</span>
                      {c.name}
                    </span>
                    <span className="font-mono font-bold text-slate-900 text-sm">
                      {formatBDT(c.amount, { showSymbol: false, system: company.numberingSystem })}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="flex justify-between font-bold text-slate-900 border-t-2 border-slate-300 pt-2 mt-2 pl-3">
              <span className="uppercase text-slate-800 font-extrabold">Total Cost of Goods Sold (B):</span>
              <span className="font-mono font-black text-slate-900 text-sm">
                {formatBDT(pnl.totalCOGS, { symbol: company.currencySymbol, system: company.numberingSystem })}
              </span>
            </div>
          </div>

          {/* GROSS PROFIT */}
          <div className="p-3.5 bg-[#074434] text-white rounded-xl flex justify-between items-center font-bold text-sm">
            <span>GROSS PROFIT (মোট লাভ) = (A - B):</span>
            <span className="font-mono text-base font-bold tabular-nums">
              {formatBDT(pnl.grossProfit, { symbol: company.currencySymbol, system: company.numberingSystem })}
            </span>
          </div>

          {/* 3. Operating Expenses */}
          <div>
            <div className="bg-slate-100 p-2.5 rounded-lg border border-slate-300 font-bold uppercase text-slate-900 tracking-wider text-sm flex justify-between items-center">
              <span>Operating &amp; Administrative Expenses (পরিচালন ও প্রশাসনিক ব্যয়)</span>
              <span className="font-mono text-xs text-slate-600">৳ Amount</span>
            </div>
            <div className="divide-y divide-slate-100 mt-2 pl-3">
              {pnl.operatingExpenses.length === 0 ? (
                <div className="py-2 text-slate-400 italic">No operating expenses recorded.</div>
              ) : (
                pnl.operatingExpenses.map((o) => (
                  <div key={o.code} className="py-2 flex justify-between items-center hover:bg-slate-50/70 transition">
                    <span className="font-mono text-slate-800">
                      <span className="font-bold text-slate-500 mr-2">{o.code}</span>
                      {o.name}
                    </span>
                    <span className="font-mono font-bold text-rose-800 text-sm">
                      {formatBDT(o.amount, { showSymbol: false, system: company.numberingSystem })}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="flex justify-between font-bold text-slate-900 border-t-2 border-slate-300 pt-2 mt-2 pl-3">
              <span className="uppercase text-slate-800 font-extrabold">Total Operating Expenses (C):</span>
              <span className="font-mono font-black text-rose-800 text-sm">
                {formatBDT(pnl.totalOperatingExpenses, { symbol: company.currencySymbol, system: company.numberingSystem })}
              </span>
            </div>
          </div>

          {/* OPERATING PROFIT */}
          <div className="p-3 bg-slate-100 border border-slate-300 rounded-lg flex justify-between items-center font-black text-xs text-slate-950">
            <span className="uppercase tracking-wide">OPERATING PROFIT (পরিচালন মুনাফা) = (Gross Profit - C):</span>
            <span className="font-mono text-sm font-black">
              {formatBDT(pnl.operatingProfit, { symbol: company.currencySymbol, system: company.numberingSystem })}
            </span>
          </div>

          {/* 4. Financial Expenses */}
          <div>
            <div className="bg-slate-100 p-2.5 rounded-lg border border-slate-300 font-bold uppercase text-slate-900 tracking-wider text-sm flex justify-between items-center">
              <span>Financial Expenses &amp; Bank Charges (আর্থিক ব্যয় ও ব্যাংক চার্জ)</span>
              <span className="font-mono text-xs text-slate-600">৳ Amount</span>
            </div>
            <div className="divide-y divide-slate-100 mt-2 pl-3">
              {pnl.financialExpenses.length === 0 ? (
                <div className="py-2 text-slate-400 italic">No financial charges recorded.</div>
              ) : (
                pnl.financialExpenses.map((f) => (
                  <div key={f.code} className="py-2 flex justify-between items-center hover:bg-slate-50/70 transition">
                    <span className="font-mono text-slate-800">
                      <span className="font-bold text-slate-500 mr-2">{f.code}</span>
                      {f.name}
                    </span>
                    <span className="font-mono font-bold text-rose-800 text-sm">
                      {formatBDT(f.amount, { showSymbol: false, system: company.numberingSystem })}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="flex justify-between font-bold text-slate-900 border-t-2 border-slate-300 pt-2 mt-2 pl-3">
              <span className="uppercase text-slate-800 font-extrabold">Total Financial Expenses (D):</span>
              <span className="font-mono font-black text-rose-800 text-sm">
                {formatBDT(pnl.totalFinancialExpenses, { symbol: company.currencySymbol, system: company.numberingSystem })}
              </span>
            </div>
          </div>

          {/* NET PROFIT */}
          <div className={`p-4 rounded-xl border-2 flex justify-between items-center text-base font-black shadow-xs ${
            pnl.netProfit >= 0
              ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
              : 'bg-rose-50 border-rose-400 text-rose-950'
          }`}>
            <div>
              <span>NET PROFIT / (LOSS) BEFORE TAX (কর-পূর্ববর্তী নীট লাভ/ক্ষতি):</span>
              <div className="text-[10px] font-normal text-slate-600 font-sans mt-0.5">
                Surplus transferred to Retained Earnings on the Balance Sheet.
              </div>
            </div>
            <span className="font-mono text-xl font-black">
              {formatBDT(pnl.netProfit, { symbol: company.currencySymbol, system: company.numberingSystem })}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
