import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Coins, ExternalLink, ArrowDownLeft, ArrowUpRight, Calendar, ChevronDown } from 'lucide-react';
import { PettyCashRecord, CompanyProfile, AccountHead, Voucher, FinancialYear } from '../../types';
import { compareLedgerEntryOrder } from '../../utils/accountingEngine';
import { formatBDT, formatDateBD } from '../../utils/formatters';
import { PdfDownloadButton } from '../PdfDownloadButton';
import { ReportPrintButton } from '../ReportPrintButton';

interface PettyCashStatementProps {
  company: CompanyProfile;
  pettyCashRecords?: PettyCashRecord[];
  accounts: AccountHead[];
  vouchers: Voucher[];
  activeFY?: FinancialYear;
  financialYears?: FinancialYear[];
  onSelectFY?: (id: string) => void;
  onSaveVouchers?: (vouchers: Voucher[]) => void;
  onSaveRecords?: (records: PettyCashRecord[]) => void;
  onViewVoucher?: (voucher: Voucher) => void;
}

interface PettyCashLedgerRow {
  id: string;
  serialNo?: number;
  voucherId?: string;
  voucherNo: string;
  date: string;
  createdAt?: string;
  type: 'replenish' | 'expense';
  payee: string;
  contraAccountId?: string;
  contraAccountName: string;
  contraAccountCode?: string;
  narration: string;
  billRef?: string;
  debit: number; // Inflow / Replenishment
  credit: number; // Outflow / Expense
  balance: number;
  source: 'ledger' | 'record';
  rawVoucher?: Voucher;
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

export const PettyCashStatement: React.FC<PettyCashStatementProps> = ({
  company,
  pettyCashRecords = [],
  accounts,
  vouchers,
  activeFY,
  financialYears = [],
  onSelectFY,
  onViewVoucher,
}) => {
  // Locate the Petty Cash Head from Chart of Accounts
  const pettyCashAccount = useMemo(() => {
    return (
      accounts.find((a) => a.id === 'acc-1115' || a.code === '1115') ||
      accounts.find((a) => a.isBankOrCash && a.name.toLowerCase().includes('petty')) ||
      accounts.find((a) => a.name.toLowerCase().includes('petty cash')) ||
      accounts.find((a) => a.code === '1110') ||
      accounts[0]
    );
  }, [accounts]);

  // Date range filter based on financial year
  const [startDate, setStartDate] = useState<string>(activeFY?.startDate || '2025-07-01');
  const [endDate, setEndDate] = useState<string>(activeFY?.endDate || '2026-06-30');

  const fromDateInputRef = useRef<HTMLInputElement>(null);
  const toDateInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeFY) {
      setStartDate(activeFY.startDate);
      setEndDate(activeFY.endDate);
    }
  }, [activeFY?.id, activeFY?.startDate, activeFY?.endDate]);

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

  // Compute Opening Balance before startDate from GL
  const openingBalance = useMemo(() => {
    let bal = (pettyCashAccount?.openingType === 'debit' ? pettyCashAccount.openingBalance : -pettyCashAccount.openingBalance) || 0;
    if (!pettyCashAccount) return bal;

    // Add net movements from vouchers prior to startDate
    vouchers.forEach((v) => {
      if (v.date < startDate) {
        v.entries.forEach((e) => {
          if (e.accountId === pettyCashAccount.id) {
            bal += (e.debit || 0) - (e.credit || 0);
          }
        });
      }
    });

    return bal;
  }, [pettyCashAccount, vouchers, startDate]);

  // Build the Ledger Statement Rows from Vouchers
  const { ledgerRows, totalInflow, totalOutflow, closingBalance } = useMemo(() => {
    if (!pettyCashAccount) {
      return { ledgerRows: [], totalInflow: 0, totalOutflow: 0, closingBalance: 0 };
    }

    const rows: PettyCashLedgerRow[] = [];
    let runningBal = openingBalance;
    let sumInflow = 0;
    let sumOutflow = 0;

    // 1. Gather all GL vouchers that touch the petty cash account in the selected period
    const periodVouchers = [...vouchers]
      .filter((v) => v.date >= startDate && v.date <= endDate)
      .sort((a, b) =>
        compareLedgerEntryOrder(
          { date: a.date, id: a.id, createdAt: a.createdAt, docNo: a.voucherNo },
          { date: b.date, id: b.id, createdAt: b.createdAt, docNo: b.voucherNo }
        )
      );

    periodVouchers.forEach((v) => {
      const pcEntries = v.entries.filter((e) => e.accountId === pettyCashAccount.id);
      if (pcEntries.length === 0) return;

      // Find opposite (contra/expense) entries for clear reporting
      const oppEntries = v.entries.filter((e) => e.accountId !== pettyCashAccount.id);
      const oppEntry = oppEntries[0];

      pcEntries.forEach((pcEntry) => {
        const isDebit = pcEntry.debit > 0;
        const debitAmt = pcEntry.debit || 0;
        const creditAmt = pcEntry.credit || 0;

        runningBal += debitAmt - creditAmt;
        sumInflow += debitAmt;
        sumOutflow += creditAmt;

        rows.push({
          id: `gl-${v.id}-${pcEntry.id}`,
          voucherId: v.id,
          voucherNo: v.voucherNo,
          date: v.date,
          createdAt: v.createdAt,
          type: isDebit ? 'replenish' : 'expense',
          payee: v.partyName || (isDebit ? 'Bank / Cash Replenishment' : 'Petty Expense Payee'),
          contraAccountId: oppEntry?.accountId,
          contraAccountName: oppEntry?.accountName || (isDebit ? 'Contra Funding Source' : 'General Expense'),
          contraAccountCode: oppEntry?.accountCode,
          narration: pcEntry.description || v.narration || '',
          billRef: v.referenceNo,
          debit: debitAmt,
          credit: creditAmt,
          balance: runningBal,
          source: 'ledger',
          rawVoucher: v,
        });
      });
    });

    // 2. Also incorporate any demo pettyCashRecords that might not yet be in vouchers
    const existingVoucherNos = new Set(periodVouchers.map((v) => v.voucherNo));
    pettyCashRecords
      .filter((r) => r.date >= startDate && r.date <= endDate)
      .forEach((r) => {
        if (!existingVoucherNos.has(r.voucherNo)) {
          const isReplenish = r.type === 'replenish';
          const debitAmt = isReplenish ? r.amount : 0;
          const creditAmt = isReplenish ? 0 : r.amount;

          runningBal += debitAmt - creditAmt;
          sumInflow += debitAmt;
          sumOutflow += creditAmt;

          rows.push({
            id: r.id,
            voucherNo: r.voucherNo,
            date: r.date,
            type: r.type,
            payee: r.payee,
            contraAccountId: r.expenseAccountId,
            contraAccountName: r.expenseAccountName,
            narration: r.description,
            billRef: r.billRef,
            debit: debitAmt,
            credit: creditAmt,
            balance: runningBal,
            source: 'record',
          });
        }
      });

    // Sort all rows chronologically and strictly by entry order (serial by entry)
    rows.sort((a, b) =>
      compareLedgerEntryOrder(
        { date: a.date, id: a.voucherId || a.id, createdAt: a.createdAt, docNo: a.voucherNo },
        { date: b.date, id: b.voucherId || b.id, createdAt: b.createdAt, docNo: b.voucherNo }
      )
    );

    // Recompute accurate running balance and assign sequential serial number in entry order
    let recomputedBal = openingBalance;
    const finalRows = rows.map((r, idx) => {
      recomputedBal += r.debit - r.credit;
      return { ...r, serialNo: idx + 1, balance: recomputedBal };
    });

    return {
      ledgerRows: finalRows,
      totalInflow: sumInflow,
      totalOutflow: sumOutflow,
      closingBalance: recomputedBal,
    };
  }, [pettyCashAccount, vouchers, pettyCashRecords, startDate, endDate, openingBalance]);

  const printRef = useRef<HTMLDivElement>(null);

  return (
    <div className="space-y-6">
      {/* Control Bar & Inline Filter Head */}
      <div className="no-print bg-white rounded-xl border border-slate-200 shadow-xs">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold text-slate-900 flex items-center">
              <Coins className="w-5 h-5 text-emerald-600 mr-2 shrink-0" />
              <span className="truncate">Petty Cash Statement &amp; Imprest Fund (খুচরা নগদ খতিয়ান)</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              General Ledger integrated cash book tracking daily office expenses, refreshments, conveyance, and float replenishments directly from vouchers.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-nowrap">
            <PdfDownloadButton
              targetRef={printRef}
              fileName={`Petty_Cash_Statement_${activeFY?.name || 'FY'}_${startDate}_to_${endDate}`}
              orientation="landscape"
            />
            <ReportPrintButton
              targetRef={printRef}
              fileName={`Petty_Cash_Statement_${activeFY?.name || 'FY'}_${startDate}_to_${endDate}`}
              orientation="landscape"
              label="Print Report"
              title="Print Petty Cash Statement"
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

      {/* 4 Financial Metric Cards directly from GL */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">GL Opening Balance</span>
          <div className="text-xl font-black text-slate-800 font-mono mt-1">
            {formatBDT(openingBalance, { system: company.numberingSystem, symbol: company.currencySymbol })}
          </div>
          <span className="text-[10px] text-slate-400 font-medium">As of {formatDateBD(startDate)}</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider">Replenishments (Dr)</span>
            <ArrowDownLeft className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-xl font-black text-indigo-700 font-mono mt-1">
            +{formatBDT(totalInflow, { system: company.numberingSystem, symbol: company.currencySymbol })}
          </div>
          <span className="text-[10px] text-indigo-500 font-medium">Cash drawn from bank / main cash</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-rose-600 uppercase tracking-wider">Petty Expenses (Cr)</span>
            <ArrowUpRight className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-xl font-black text-rose-700 font-mono mt-1">
            -{formatBDT(totalOutflow, { system: company.numberingSystem, symbol: company.currencySymbol })}
          </div>
          <span className="text-[10px] text-rose-500 font-medium">General ledger expense outflows</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs bg-linear-to-br from-emerald-50/50 to-white">
          <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Current Cash in Box</span>
          <div className="text-xl font-black text-emerald-700 font-mono mt-1">
            {formatBDT(closingBalance, { system: company.numberingSystem, symbol: company.currencySymbol })}
          </div>
          <span className="text-[10px] text-emerald-600 font-bold">General Ledger verified balance</span>
        </div>
      </div>

      {/* Printable Statement Sheet */}
      <div ref={printRef} className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 print-container">
        <div className="text-center pb-4 mb-4 border-b-2 border-slate-900">
          <h2 className="text-xl font-black uppercase text-slate-950">{company.legalName || company.companyName}</h2>
          <p className="text-xs text-slate-600">{company.address}, {company.city} | BIN: {company.binNumber}</p>
          <div className="mt-2 inline-block px-4 py-1 bg-slate-100 rounded text-xs font-bold uppercase tracking-wider text-slate-900 border border-slate-300">
            PETTY CASH LEDGER STATEMENT (খুচরা নগদ খতিয়ান)
          </div>
          <div className="text-xs text-slate-500 font-medium mt-1">
            General Ledger Head: {pettyCashAccount?.code} - {pettyCashAccount?.name} | Period: {formatDateBD(startDate)} to {formatDateBD(endDate)}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse border border-slate-300 min-w-[1000px]">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-700 uppercase tracking-wider">
                <th className="py-2.5 px-2.5 border-r border-slate-300 w-12 text-center whitespace-nowrap">SL</th>
                <th className="py-2.5 px-3 border-r border-slate-300 w-24 whitespace-nowrap">Date</th>
                <th className="py-2.5 px-3 border-r border-slate-300 w-32 whitespace-nowrap">Voucher #</th>
                <th className="py-2.5 px-3 border-r border-slate-300 w-40 whitespace-nowrap">Payee / Recipient</th>
                <th className="py-2.5 px-3 border-r border-slate-300 w-52 whitespace-nowrap">Opposite Account Head</th>
                <th className="py-2.5 px-3 border-r border-slate-300 min-w-[200px]">Narration &amp; Particulars</th>
                <th className="py-2.5 px-3 border-r border-slate-300 text-right w-28 whitespace-nowrap text-indigo-700">Inflow (Dr) ৳</th>
                <th className="py-2.5 px-3 border-r border-slate-300 text-right w-28 whitespace-nowrap text-rose-700">Outflow (Cr) ৳</th>
                <th className="py-2.5 px-3 text-right w-32 whitespace-nowrap text-emerald-800">Balance ৳</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {/* Opening Row */}
              <tr className="bg-slate-50 font-bold border-b border-slate-200">
                <td className="py-2.5 px-2.5 border-r border-slate-200 font-mono text-slate-400 text-center">
                  -
                </td>
                <td className="py-2.5 px-3 border-r border-slate-200 font-mono text-slate-600 whitespace-nowrap">
                  {formatDateBD(startDate)}
                </td>
                <td className="py-2.5 px-3 border-r border-slate-200 font-mono text-slate-500">
                  -
                </td>
                <td className="py-2.5 px-3 border-r border-slate-200 font-semibold text-slate-800" colSpan={2}>
                  OPENING FLOAT BALANCE B/F
                </td>
                <td className="py-2.5 px-3 border-r border-slate-200 text-slate-500 italic">
                  Book balance brought forward from general ledger prior period
                </td>
                <td className="py-2.5 px-3 border-r border-slate-200 text-right font-mono text-slate-400">
                  -
                </td>
                <td className="py-2.5 px-3 border-r border-slate-200 text-right font-mono text-slate-400">
                  -
                </td>
                <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900">
                  {formatBDT(openingBalance, { showSymbol: false, system: company.numberingSystem })}
                </td>
              </tr>

              {ledgerRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    <p className="font-semibold text-slate-600">No Petty Cash Ledger Entries Found in this Period</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Post Payment or Contra Vouchers affecting the Petty Cash Imprest Fund from Vouchers to see entries here.
                    </p>
                  </td>
                </tr>
              ) : (
                ledgerRows.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-2 px-2.5 border-r border-slate-200 font-mono font-bold text-slate-500 text-center">
                      {r.serialNo ?? idx + 1}
                    </td>
                    <td className="py-2 px-3 border-r border-slate-200 font-mono text-slate-600 whitespace-nowrap">
                      {formatDateBD(r.date)}
                    </td>
                    <td className="py-2 px-3 border-r border-slate-200 font-mono font-bold text-slate-900 whitespace-nowrap">
                      {r.rawVoucher && onViewVoucher ? (
                        <button
                          type="button"
                          onClick={() => onViewVoucher(r.rawVoucher!)}
                          className="text-emerald-700 hover:text-emerald-900 hover:underline flex items-center space-x-1 cursor-pointer"
                          title="Click to view full accounting voucher"
                        >
                          <span>{r.voucherNo}</span>
                          <ExternalLink className="w-2.5 h-2.5 inline opacity-70" />
                        </button>
                      ) : (
                        <span>{r.voucherNo}</span>
                      )}
                    </td>
                    <td className="py-2 px-3 border-r border-slate-200 font-semibold text-slate-900 whitespace-nowrap">
                      {r.payee}
                    </td>
                    <td className="py-2 px-3 border-r border-slate-200 text-slate-700 font-medium">
                      <div>
                        {r.contraAccountCode && (
                          <span className="font-mono text-[10px] text-slate-400 mr-1">
                            [{r.contraAccountCode}]
                          </span>
                        )}
                        <span>{r.contraAccountName}</span>
                      </div>
                    </td>
                    <td className="py-2 px-3 border-r border-slate-200 text-slate-600">
                      <span>{r.narration}</span>
                      {r.billRef && (
                        <span className="font-mono text-[10px] text-slate-400 ml-1.5 px-1 py-0.2 bg-slate-100 rounded border border-slate-200">
                          Ref: {r.billRef}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 border-r border-slate-200 text-right font-mono font-bold text-indigo-700 whitespace-nowrap">
                      {r.debit > 0 ? `+${formatBDT(r.debit, { showSymbol: false, system: company.numberingSystem })}` : '-'}
                    </td>
                    <td className="py-2 px-3 border-r border-slate-200 text-right font-mono font-bold text-rose-700 whitespace-nowrap">
                      {r.credit > 0 ? `-${formatBDT(r.credit, { showSymbol: false, system: company.numberingSystem })}` : '-'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-black text-slate-900 whitespace-nowrap">
                      {formatBDT(r.balance, { showSymbol: false, system: company.numberingSystem })}
                    </td>
                  </tr>
                ))
              )}

              {/* Totals & Closing Row */}
              <tr className="bg-slate-100 font-black border-t-2 border-slate-300 text-slate-900">
                <td className="py-2.5 px-3 border-r border-slate-300 uppercase" colSpan={6}>
                  TOTAL MOVEMENTS &amp; CLOSING CASH IN BOX
                </td>
                <td className="py-2.5 px-3 border-r border-slate-300 text-right font-mono text-indigo-800 whitespace-nowrap">
                  +{formatBDT(totalInflow, { showSymbol: false, system: company.numberingSystem })}
                </td>
                <td className="py-2.5 px-3 border-r border-slate-300 text-right font-mono text-rose-800 whitespace-nowrap">
                  -{formatBDT(totalOutflow, { showSymbol: false, system: company.numberingSystem })}
                </td>
                <td className="py-2.5 px-3 text-right font-mono text-emerald-800 text-sm whitespace-nowrap">
                  {formatBDT(closingBalance, { showSymbol: false, system: company.numberingSystem })}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Signatures for Print */}
        <div className="grid grid-cols-3 gap-6 pt-16 mt-8 border-t border-slate-200 text-center text-xs font-bold text-slate-600 print-signatures">
          <div>
            <div className="border-t border-slate-400 pt-1">Petty Cash Custodian</div>
          </div>
          <div>
            <div className="border-t border-slate-400 pt-1">Internal Auditor / Accountant</div>
          </div>
          <div>
            <div className="border-t border-slate-400 pt-1">Managing Director / CFO</div>
          </div>
        </div>
      </div>
    </div>
  );
};
