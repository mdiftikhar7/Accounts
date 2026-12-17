import React, { useState, useEffect, useRef } from 'react';
import { Scale, Download, CheckCircle2, AlertCircle, Calendar, ChevronDown } from 'lucide-react';
import { AccountHead, Voucher, CompanyProfile, FinancialYear } from '../../types';
import { calculateTrialBalance } from '../../utils/accountingEngine';
import { formatBDT, formatDateBD } from '../../utils/formatters';
import { PdfDownloadButton } from '../PdfDownloadButton';
import { ReportPrintButton } from '../ReportPrintButton';

interface TrialBalanceProps {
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

export const TrialBalance: React.FC<TrialBalanceProps> = ({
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

  const { items, totalDebit, totalCredit, isBalanced, diff, priorRetainedEarningsClosed } =
    calculateTrialBalance(accounts, vouchers, endDate, startDate, financialYears, activeFY);

  const equityItems = items.filter((i) => i.type === 'equity');
  const totalOwnersEquity = equityItems.reduce((sum, i) => sum + (i.credit - i.debit), 0);

  const sectionDefinitions: Array<{
    key: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
    title: string;
    bangla: string;
    badgeBg: string;
  }> = [
    { key: 'asset', title: 'Assets', bangla: 'সম্পদসমূহ', badgeBg: 'bg-emerald-50/60 text-emerald-950' },
    { key: 'liability', title: 'Liabilities', bangla: 'দায়সমূহ', badgeBg: 'bg-amber-50/60 text-amber-950' },
    { key: 'equity', title: "Owners' Equity", bangla: 'মালিকানাস্বত্ব', badgeBg: 'bg-indigo-50/70 text-indigo-950' },
    { key: 'revenue', title: 'Revenue / Income', bangla: 'আয়সমূহ', badgeBg: 'bg-teal-50/60 text-teal-950' },
    { key: 'expense', title: 'Expenses', bangla: 'ব্যয়সমূহ', badgeBg: 'bg-rose-50/60 text-rose-950' },
  ];

  const groupedSections = sectionDefinitions
    .map((sec) => {
      const secItems = items.filter((item) => item.type === sec.key);
      const secDebit = secItems.reduce((s, i) => s + i.debit, 0);
      const secCredit = secItems.reduce((s, i) => s + i.credit, 0);
      return { ...sec, items: secItems, totalDebit: secDebit, totalCredit: secCredit };
    })
    .filter((sec) => sec.items.length > 0);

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

  const formatTypeLabel = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'asset':
        return 'Asset';
      case 'liability':
        return 'Liability';
      case 'equity':
        return "Owners' Equity";
      case 'revenue':
        return 'Revenue';
      case 'expense':
        return 'Expense';
      default:
        return type;
    }
  };

  const handleExportCSV = () => {
    const headers = ['Account Code', 'Account Title', 'Major Type', 'Category', 'Debit (BDT)', 'Credit (BDT)'];
    const rows = [
      [`TRIAL BALANCE STATEMENT (রেওয়ামিল)`],
      [`Company: ${company.companyName}`],
      [`Financial Year: ${activeFY?.name || 'FY 2025-2026'} (${startDate} to ${endDate})`],
      [`Period: ${startDate} to ${endDate}`],
      [''],
      headers,
      ...items.map((i) => [
        i.code,
        `"${i.name.replace(/"/g, '""')}"`,
        formatTypeLabel(i.type),
        i.category.replace(/_/g, ' '),
        i.debit.toFixed(2),
        i.credit.toFixed(2),
      ]),
      ['Total', '', '', '', totalDebit.toFixed(2), totalCredit.toFixed(2)]
    ];

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map(e => Array.isArray(e) ? e.join(',') : e).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `TrialBalance_${activeFY?.name || 'FY'}_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getCategoryBadge = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'asset':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'liability':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'equity':
        return 'bg-indigo-50 text-indigo-800 border-indigo-200';
      case 'revenue':
        return 'bg-teal-50 text-teal-800 border-teal-200';
      case 'expense':
        return 'bg-rose-50 text-rose-800 border-rose-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Control Bar & Inline Filter Head */}
      <div className="no-print bg-white rounded-xl border border-slate-200 shadow-xs">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold text-slate-900 flex items-center">
              <Scale className="w-5 h-5 text-emerald-600 mr-2 shrink-0" />
              <span className="truncate">Trial Balance Statement (রেওয়ামিল)</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Summary of all ledger balances based on Financial Year setup to verify double-entry equality (Debit = Credit).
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
              fileName={`Trial_Balance_${activeFY?.name || 'FY'}_${startDate}_to_${endDate}`}
              orientation="portrait"
            />
            <ReportPrintButton
              targetRef={printRef}
              fileName={`Trial_Balance_${activeFY?.name || 'FY'}_${startDate}_to_${endDate}`}
              orientation="portrait"
              label="Print Report"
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

      {/* Balance Verification & Metrics Banner */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Debits (Dr)</div>
          <div className="text-lg font-black font-mono text-emerald-700 mt-1 tabular-nums">
            {formatBDT(totalDebit, { symbol: company.currencySymbol, system: company.numberingSystem })}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Credits (Cr)</div>
          <div className="text-lg font-black font-mono text-rose-700 mt-1 tabular-nums">
            {formatBDT(totalCredit, { symbol: company.currencySymbol, system: company.numberingSystem })}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-indigo-200/80 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">Owners' Equity (Cr)</div>
          <div className="text-lg font-black font-mono text-indigo-900 mt-1 tabular-nums">
            {formatBDT(totalOwnersEquity, { symbol: company.currencySymbol, system: company.numberingSystem })}
          </div>
          {Math.abs(priorRetainedEarningsClosed) >= 0.01 && (
            <div className="text-[10px] text-slate-500 mt-0.5 truncate">
              Incl. prior-FY Retained Earnings: {formatBDT(priorRetainedEarningsClosed, { symbol: company.currencySymbol, system: company.numberingSystem })}
            </div>
          )}
        </div>

        <div className={`p-4 rounded-xl border shadow-2xs flex items-center justify-between ${
          isBalanced
            ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950'
            : 'bg-rose-50/90 border-rose-300 text-rose-950'
        }`}>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider">Double-Entry Status</div>
            <div className="text-xs font-black mt-0.5 flex items-center">
              {isBalanced ? (
                <>
                  <CheckCircle2 className="w-4 h-4 mr-1 text-emerald-600 shrink-0" />
                  <span>Equilibrium Balanced</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 mr-1 text-rose-600 shrink-0" />
                  <span>Diff: {formatBDT(diff, { system: company.numberingSystem, symbol: company.currencySymbol })}</span>
                </>
              )}
            </div>
          </div>
          <div className="text-[10px] font-mono uppercase font-black px-2 py-0.5 rounded bg-white/80 border border-current">
            {isBalanced ? 'BALANCED' : 'UNBALANCED'}
          </div>
        </div>
      </div>

      {/* Printable Sheet */}
      <div ref={printRef} className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 print-container">
        <div className="text-center pb-4 mb-4 border-b-2 border-slate-900">
          <h2 className="text-xl font-black uppercase text-slate-950">{company.legalName || company.companyName}</h2>
          <p className="text-xs text-slate-600">{company.address}, {company.city} | BIN: {company.binNumber}</p>
          <div className="mt-2 inline-block px-4 py-1 bg-slate-100 rounded text-xs font-bold uppercase tracking-wider text-slate-900 border border-slate-300">
            TRIAL BALANCE (রেওয়ামিল)
          </div>
          <div className="text-[11px] text-slate-600 mt-1 font-mono">
            Financial Year: <span className="font-bold text-slate-900">{activeFY?.name || 'FY 2025-2026'}</span> | Period: {formatDateBD(startDate)} to {formatDateBD(endDate)}
          </div>
        </div>

        <table className="w-full text-left text-xs border-collapse border border-slate-300 mb-4">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-800 uppercase tracking-wider">
              <th className="py-2.5 px-3 border-r border-slate-300 w-24">Code</th>
              <th className="py-2.5 px-3 border-r border-slate-300">Account Head Description</th>
              <th className="py-2.5 px-3 border-r border-slate-300 w-44 text-center">Classification</th>
              <th className="py-2.5 px-3 border-r border-slate-300 text-right w-40">Debit (Dr) ৳</th>
              <th className="py-2.5 px-3 text-right w-40">Credit (Cr) ৳</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {groupedSections.map((section) => (
              <React.Fragment key={section.key}>
                <tr className={`${section.badgeBg} border-t border-slate-300`}>
                  <td colSpan={5} className="py-2 px-3 text-[11px] font-extrabold uppercase tracking-wider">
                    {section.title} ({section.bangla})
                  </td>
                </tr>
                {section.items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-2.5 px-3 border-r border-slate-200 font-mono font-bold text-slate-800">
                      {item.code}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200 font-semibold text-slate-900">
                      {item.name}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${getCategoryBadge(item.type)}`}>
                        {formatTypeLabel(item.type)} &bull; {item.category.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200 text-right font-mono font-bold text-emerald-800 tabular-nums">
                      {item.debit > 0 ? formatBDT(item.debit, { showSymbol: false, system: company.numberingSystem }) : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-800 tabular-nums">
                      {item.credit > 0 ? formatBDT(item.credit, { showSymbol: false, system: company.numberingSystem }) : '-'}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50/90 border-t border-slate-200 text-[11px] font-bold text-slate-700">
                  <td colSpan={3} className="py-2 px-3 border-r border-slate-200 text-right uppercase tracking-wide">
                    Subtotal &mdash; {section.title}:
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200 text-right font-mono text-emerald-900 tabular-nums">
                    {section.totalDebit > 0 ? formatBDT(section.totalDebit, { showSymbol: false, system: company.numberingSystem }) : '-'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-rose-900 tabular-nums">
                    {section.totalCredit > 0 ? formatBDT(section.totalCredit, { showSymbol: false, system: company.numberingSystem }) : '-'}
                  </td>
                </tr>
              </React.Fragment>
            ))}

            {/* Total Row with Traditional Accounting Double Line */}
            <tr className="bg-slate-100 font-black border-t-2 border-b-4 border-double border-slate-900 text-sm">
              <td colSpan={3} className="py-3 px-3 border-r border-slate-300 text-right uppercase text-slate-950 font-bold">
                Total Balance (মোট রেওয়ামিল):
              </td>
              <td className="py-3 px-3 border-r border-slate-300 text-right font-mono text-emerald-950 font-black tabular-nums">
                {formatBDT(totalDebit, { symbol: company.currencySymbol, system: company.numberingSystem })}
              </td>
              <td className="py-3 px-3 text-right font-mono text-rose-950 font-black tabular-nums">
                {formatBDT(totalCredit, { symbol: company.currencySymbol, system: company.numberingSystem })}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
