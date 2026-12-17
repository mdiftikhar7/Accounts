import React, { useState, useEffect, useRef } from 'react';
import { Scale, Download, CheckCircle2, AlertCircle, Calendar, ChevronDown } from 'lucide-react';
import { AccountHead, Voucher, CompanyProfile, FinancialYear } from '../../types';
import { calculateBalanceSheet } from '../../utils/accountingEngine';
import { formatBDT, formatDateBD } from '../../utils/formatters';
import { PdfDownloadButton } from '../PdfDownloadButton';
import { ReportPrintButton } from '../ReportPrintButton';

interface BalanceSheetProps {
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

export const BalanceSheet: React.FC<BalanceSheetProps> = ({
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

  const bs = calculateBalanceSheet(accounts, vouchers, endDate, startDate, activeFY, financialYears);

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
      ['BALANCE SHEET (STATEMENT OF FINANCIAL POSITION)'],
      [`Company: ${company.companyName}`],
      [`Financial Year: ${activeFY?.name || 'FY 2025-2026'} (${startDate} to ${endDate})`],
      [`As of Date: ${endDate}`],
      [''],
      ['Classification / Head', 'Amount (BDT)'],
      ['I. ASSETS'],
      ['A. Current Assets'],
      ...bs.currentAssets.map(a => [`  ${a.code} - ${a.name}`, a.amount.toFixed(2)]),
      ['Total Current Assets', bs.totalCurrentAssets.toFixed(2)],
      ['B. Non-Current / Fixed Assets'],
      ...bs.nonCurrentAssets.map(a => [`  ${a.code} - ${a.name}`, a.amount.toFixed(2)]),
      ['Total Non-Current Assets', bs.totalNonCurrentAssets.toFixed(2)],
      ['TOTAL ASSETS', bs.totalAssets.toFixed(2)],
      [''],
      ['II. LIABILITIES & EQUITY'],
      ['A. Current Liabilities'],
      ...bs.currentLiabilities.map(l => [`  ${l.code} - ${l.name}`, l.amount.toFixed(2)]),
      ['Total Current Liabilities', bs.totalCurrentLiabilities.toFixed(2)],
      ['B. Long Term Liabilities'],
      ...bs.longTermLiabilities.map(l => [`  ${l.code} - ${l.name}`, l.amount.toFixed(2)]),
      ['Total Long Term Liabilities', bs.totalLongTermLiabilities.toFixed(2)],
      ['TOTAL LIABILITIES', bs.totalLiabilities.toFixed(2)],
      ['C. Owners Equity'],
      ...bs.equityItems.map(e => [`  ${e.code} - ${e.name}`, e.amount.toFixed(2)]),
      [`Retained Earnings (Forwarded from Previous FY ${bs.priorFYName ? `[${bs.priorFYName}]` : ''})`, bs.retainedEarningsForwarded.toFixed(2)],
      ['Retained Earnings (Current Year P&L Surplus)', bs.retainedEarningsCurrentYear.toFixed(2)],
      ['Total Retained Earnings', bs.totalRetainedEarnings.toFixed(2)],
      ['TOTAL EQUITY', bs.totalEquity.toFixed(2)],
      ['TOTAL LIABILITIES & EQUITY', bs.totalLiabilitiesAndEquity.toFixed(2)]
    ];

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map(e => Array.isArray(e) ? e.join(',') : e).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `BalanceSheet_${activeFY?.name || 'FY'}_${endDate}.csv`);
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
              <Scale className="w-5 h-5 text-emerald-600 mr-2 shrink-0" />
              <span className="truncate">Balance Sheet (উদ্বৃত্তপত্র / আর্থিক অবস্থার বিবরণী)</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Statement of Financial Position based on Financial Year setup: Assets = Liabilities + Equity as per BAS / BFRS.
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
              fileName={`Balance_Sheet_${activeFY?.name || 'FY'}_${endDate}`}
              orientation="portrait"
            />
            <ReportPrintButton
              targetRef={printRef}
              fileName={`Balance_Sheet_${activeFY?.name || 'FY'}_${endDate}`}
              orientation="portrait"
              label="Print Sheet"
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
      <div className="no-print grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Assets</div>
          <div className="text-lg font-black font-mono text-emerald-700 mt-1">
            {formatBDT(bs.totalAssets, { symbol: company.currencySymbol, system: company.numberingSystem })}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Liabilities</div>
          <div className="text-lg font-black font-mono text-amber-700 mt-1">
            {formatBDT(bs.totalLiabilities, { symbol: company.currencySymbol, system: company.numberingSystem })}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Owners' Equity</div>
          <div className="text-lg font-black font-mono text-indigo-700 mt-1">
            {formatBDT(bs.totalEquity, { symbol: company.currencySymbol, system: company.numberingSystem })}
          </div>
        </div>

        <div className={`p-4 rounded-xl border shadow-2xs flex items-center justify-between ${
          bs.isBalanced
            ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950'
            : 'bg-rose-50/90 border-rose-300 text-rose-950'
        }`}>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider">Accounting Equation</div>
            <div className="text-xs font-black mt-0.5 flex items-center">
              {bs.isBalanced ? (
                <>
                  <CheckCircle2 className="w-4 h-4 mr-1 text-emerald-600 shrink-0" />
                  <span>A = L + E Verified</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 mr-1 text-rose-600 shrink-0" />
                  <span>Diff: {formatBDT(bs.difference, { system: company.numberingSystem, symbol: company.currencySymbol })}</span>
                </>
              )}
            </div>
          </div>
          <div className="text-[10px] font-mono uppercase font-black px-2 py-0.5 rounded bg-white/80 border border-current">
            {bs.isBalanced ? 'BALANCED' : 'UNBALANCED'}
          </div>
        </div>
      </div>

      {/* Printable Sheet */}
      <div ref={printRef} className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 sm:p-8 print-container max-w-4xl mx-auto">
        <div className="text-center pb-4 mb-6 border-b-2 border-slate-900">
          <h2 className="text-xl font-black uppercase text-slate-950">{company.legalName || company.companyName}</h2>
          <p className="text-xs text-slate-600">{company.address}, {company.city} | BIN: {company.binNumber}</p>
          <div className="mt-2 inline-block px-4 py-1 bg-slate-100 rounded text-xs font-bold uppercase tracking-wider text-slate-900 border border-slate-300">
            STATEMENT OF FINANCIAL POSITION (উদ্বৃত্তপত্র)
          </div>
          <div className="text-[11px] text-slate-600 mt-1 font-mono">
            Financial Year: <span className="font-bold text-slate-900">{activeFY?.name || 'FY 2025-2026'}</span> | Period: {formatDateBD(startDate)} to {formatDateBD(endDate)} | As of: {formatDateBD(endDate)}
          </div>
        </div>

        <div className="space-y-6 text-xs">
          {/* I. ASSETS */}
          <div>
            <div className="bg-slate-100 p-2.5 rounded-lg border border-slate-300 font-bold uppercase text-slate-900 tracking-wider text-sm flex justify-between items-center">
              <span>I. ASSETS (সম্পদসমূহ)</span>
              <span className="font-mono text-xs text-slate-600">৳ Amount</span>
            </div>

            {/* A. Current Assets */}
            <div className="mt-3">
              <span className="font-bold text-slate-800 uppercase block mb-1">A. Current Assets (চলতি সম্পদ):</span>
              <div className="divide-y divide-slate-100 pl-3">
                {bs.currentAssets.map((a) => (
                  <div key={a.code} className="py-2 flex justify-between items-center hover:bg-slate-50/70 transition">
                    <span className="font-mono text-slate-800">
                      <span className="font-bold text-slate-500 mr-2">{a.code}</span>
                      {a.name}
                    </span>
                    <span className="font-mono font-bold text-slate-900 text-sm">
                      {formatBDT(a.amount, { showSymbol: false, system: company.numberingSystem })}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-bold text-slate-900 border-t border-slate-300 pt-2 mt-1 pl-3">
                <span className="uppercase text-slate-700">Total Current Assets:</span>
                <span className="font-mono font-black text-slate-950">
                  {formatBDT(bs.totalCurrentAssets, { symbol: company.currencySymbol, system: company.numberingSystem })}
                </span>
              </div>
            </div>

            {/* B. Non-Current Assets */}
            <div className="mt-4">
              <span className="font-bold text-slate-800 uppercase block mb-1">B. Non-Current Assets (স্থায়ী সম্পদ):</span>
              <div className="divide-y divide-slate-100 pl-3">
                {bs.nonCurrentAssets.map((a) => (
                  <div key={a.code} className="py-2 flex justify-between items-center hover:bg-slate-50/70 transition">
                    <span className="font-mono text-slate-800">
                      <span className="font-bold text-slate-500 mr-2">{a.code}</span>
                      {a.name}
                    </span>
                    <span className="font-mono font-bold text-slate-900 text-sm">
                      {formatBDT(a.amount, { showSymbol: false, system: company.numberingSystem })}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-bold text-slate-900 border-t border-slate-300 pt-2 mt-1 pl-3">
                <span className="uppercase text-slate-700">Total Non-Current Assets:</span>
                <span className="font-mono font-black text-slate-950">
                  {formatBDT(bs.totalNonCurrentAssets, { symbol: company.currencySymbol, system: company.numberingSystem })}
                </span>
              </div>
            </div>

            {/* TOTAL ASSETS */}
            <div className="mt-4 p-3.5 bg-[#074434] text-white rounded-xl flex justify-between items-center font-bold text-sm">
              <span>TOTAL ASSETS (মোট সম্পদ):</span>
              <span className="font-mono text-base font-bold tabular-nums">
                {formatBDT(bs.totalAssets, { symbol: company.currencySymbol, system: company.numberingSystem })}
              </span>
            </div>
          </div>

          {/* II. LIABILITIES & EQUITY */}
          <div>
            <div className="bg-slate-100 p-2.5 rounded-lg border border-slate-300 font-bold uppercase text-slate-900 tracking-wider text-sm flex justify-between items-center">
              <span>II. LIABILITIES &amp; EQUITY (দায় ও মালিকানাস্বত্ব)</span>
              <span className="font-mono text-xs text-slate-600">৳ Amount</span>
            </div>

            {/* A. Current Liabilities */}
            <div className="mt-3">
              <span className="font-bold text-slate-800 uppercase block mb-1">A. Current Liabilities (চলতি দায়):</span>
              <div className="divide-y divide-slate-100 pl-3">
                {bs.currentLiabilities.map((l) => (
                  <div key={l.code} className="py-2 flex justify-between items-center hover:bg-slate-50/70 transition">
                    <span className="font-mono text-slate-800">
                      <span className="font-bold text-slate-500 mr-2">{l.code}</span>
                      {l.name}
                    </span>
                    <span className="font-mono font-bold text-slate-900 text-sm">
                      {formatBDT(l.amount, { showSymbol: false, system: company.numberingSystem })}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-bold text-slate-900 border-t border-slate-300 pt-2 mt-1 pl-3">
                <span className="uppercase text-slate-700">Total Current Liabilities:</span>
                <span className="font-mono font-black text-slate-950">
                  {formatBDT(bs.totalCurrentLiabilities, { symbol: company.currencySymbol, system: company.numberingSystem })}
                </span>
              </div>
            </div>

            {/* B. Long Term Liabilities */}
            <div className="mt-4">
              <span className="font-bold text-slate-800 uppercase block mb-1">B. Long-Term Liabilities (দীর্ঘমেয়াদী দায়):</span>
              <div className="divide-y divide-slate-100 pl-3">
                {bs.longTermLiabilities.map((l) => (
                  <div key={l.code} className="py-2 flex justify-between items-center hover:bg-slate-50/70 transition">
                    <span className="font-mono text-slate-800">
                      <span className="font-bold text-slate-500 mr-2">{l.code}</span>
                      {l.name}
                    </span>
                    <span className="font-mono font-bold text-slate-900 text-sm">
                      {formatBDT(l.amount, { showSymbol: false, system: company.numberingSystem })}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-bold text-slate-900 border-t border-slate-300 pt-2 mt-1 pl-3">
                <span className="uppercase text-slate-700">Total Long-Term Liabilities:</span>
                <span className="font-mono font-black text-slate-950">
                  {formatBDT(bs.totalLongTermLiabilities, { symbol: company.currencySymbol, system: company.numberingSystem })}
                </span>
              </div>
            </div>

            {/* TOTAL LIABILITIES */}
            <div className="mt-3 p-2.5 bg-slate-50 border border-slate-300 rounded-lg flex justify-between items-center font-black text-slate-900">
              <span className="uppercase text-slate-800">Total Liabilities (A + B):</span>
              <span className="font-mono text-sm font-black">
                {formatBDT(bs.totalLiabilities, { symbol: company.currencySymbol, system: company.numberingSystem })}
              </span>
            </div>

            {/* C. Owners Equity */}
            <div className="mt-5">
              <div className="bg-slate-100 p-2.5 rounded-lg border border-slate-300 font-bold text-slate-900 uppercase tracking-wider mb-2 flex justify-between items-center">
                <span>C. Owners' Equity (মালিকানাস্বত্ব):</span>
                <span className="font-mono text-[11px] font-normal lowercase text-slate-600">retained earnings &amp; share capital</span>
              </div>
              <div className="divide-y divide-slate-100 pl-3">
                {bs.equityItems.map((e) => (
                  <div key={e.code} className="py-2 flex justify-between items-center hover:bg-slate-50/70 transition">
                    <span className="font-mono text-slate-800">
                      <span className="font-bold text-slate-500 mr-2">{e.code}</span>
                      {e.name}
                    </span>
                    <span className="font-mono font-bold text-slate-900 text-sm">
                      {formatBDT(e.amount, { showSymbol: false, system: company.numberingSystem })}
                    </span>
                  </div>
                ))}
                {/* Retained Earnings Block - Statement of Financial Position Only */}
                <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3.5 my-2 space-y-2">
                  <div className="flex items-center justify-between border-b border-emerald-200/60 pb-2">
                    <div>
                      <span className="font-black text-xs text-emerald-950 uppercase tracking-wide">
                        Retained Earnings (পুঞ্জীভূত উদ্বৃত্ত / সংরক্ষিত আয়)
                      </span>
                      <span className="text-[10px] text-emerald-700 ml-2 font-medium bg-emerald-100/70 px-2 py-0.5 rounded">
                        Balance Sheet Only
                      </span>
                    </div>
                    <span className="font-mono font-black text-sm text-emerald-950">
                      {formatBDT(bs.totalRetainedEarnings, { symbol: company.currencySymbol, system: company.numberingSystem })}
                    </span>
                  </div>

                  <div className="space-y-1.5 pl-2 text-xs">
                    <div className="flex justify-between items-center text-slate-700">
                      <span className="flex items-center">
                        <span className="w-1.5 h-1.5 bg-emerald-600 rounded-full mr-2"></span>
                        Balance Forwarded from Previous Financial Year {bs.priorFYName ? `(${bs.priorFYName})` : ''}:
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {formatBDT(bs.retainedEarningsForwarded, { symbol: company.currencySymbol, system: company.numberingSystem })}
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-slate-700">
                      <span className="flex items-center">
                        <span className="w-1.5 h-1.5 bg-teal-600 rounded-full mr-2"></span>
                        Current Year Net Profit / (Loss) Surplus (চলতি অর্থবছরের নীট লাভ/ক্ষতি):
                      </span>
                      <span className={`font-mono font-bold ${bs.retainedEarningsCurrentYear >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {formatBDT(bs.retainedEarningsCurrentYear, { symbol: company.currencySymbol, system: company.numberingSystem })}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex justify-between font-bold text-slate-900 border-t border-slate-300 pt-2 mt-2 pl-3">
                <span className="uppercase text-slate-700">Total Owners' Equity:</span>
                <span className="font-mono font-black text-indigo-950 text-sm">
                  {formatBDT(bs.totalEquity, { symbol: company.currencySymbol, system: company.numberingSystem })}
                </span>
              </div>
            </div>

            {/* TOTAL LIABILITIES & EQUITY */}
            <div className="mt-5 p-3.5 bg-[#0b1220] text-white rounded-xl flex justify-between items-center font-bold text-sm">
              <span className="uppercase tracking-wide">TOTAL LIABILITIES &amp; EQUITY (মোট দায় ও মালিকানাস্বত্ব):</span>
              <span className="font-mono text-base font-bold tabular-nums">
                {formatBDT(bs.totalLiabilitiesAndEquity, { symbol: company.currencySymbol, system: company.numberingSystem })}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
