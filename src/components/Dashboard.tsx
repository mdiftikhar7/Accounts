import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  Receipt,
  Landmark,
  Building2,
  FileSpreadsheet,
  Calendar,
  CheckCircle2,
  ReceiptText,
  Plus
} from 'lucide-react';
import { CompanyProfile, FinancialYear, Voucher, SalesInvoice, PurchaseInvoice, BankBranch, AccountHead } from '../types';
import { formatBDT } from '../utils/formatters';
import { calculateProfitAndLoss } from '../utils/accountingEngine';
import { FinTrixLogo } from './FinTrixLogo';
import { MonthlyCashflowChart } from './MonthlyCashflowChart';

interface DashboardProps {
  company: CompanyProfile;
  activeFY: FinancialYear | undefined;
  vouchers: Voucher[];
  salesInvoices: SalesInvoice[];
  purchaseInvoices: PurchaseInvoice[];
  bankBranches: BankBranch[];
  accounts: AccountHead[];
  onNavigate: (tab: any) => void;
  onViewVoucher: (v: Voucher) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  company,
  activeFY,
  vouchers,
  salesInvoices,
  purchaseInvoices,
  accounts,
  onNavigate,
}) => {
  // Calculate key totals
  const pnl = calculateProfitAndLoss(accounts, vouchers, activeFY?.startDate, activeFY?.endDate);
  
  // Calculate total cash & bank balance from asset accounts marked isBankOrCash
  const cashAndBankAccounts = accounts.filter(a => a.isBankOrCash);
  const totalCashBank = cashAndBankAccounts.reduce((sum, acc) => {
    // get net from initial + vouchers
    const accVoucherNet = vouchers.reduce((accSum, v) => {
      const entryDebit = v.entries.filter(e => e.accountId === acc.id).reduce((s, e) => s + e.debit, 0);
      const entryCredit = v.entries.filter(e => e.accountId === acc.id).reduce((s, e) => s + e.credit, 0);
      return accSum + (entryDebit - entryCredit);
    }, 0);
    const initial = acc.openingType === 'debit' ? acc.openingBalance : -acc.openingBalance;
    return sum + (initial + accVoucherNet);
  }, 0);

  // Total Accounts Receivable (Due from recorded sales invoices + opening balance)
  const totalReceivables = salesInvoices.filter(i => i.isRecorded !== false).reduce((sum, inv) => sum + inv.dueAmount, 0) + 
    (accounts.find(a => a.code === '1130')?.openingBalance || 0);

  // Total Accounts Payable (Due from recorded purchase invoices + opening balance)
  const totalPayables = purchaseInvoices.filter(p => p.isRecorded !== false).reduce((sum, bill) => sum + bill.dueAmount, 0) + 
    (accounts.find(a => a.code === '2110')?.openingBalance || 0);

  // NBR VAT liability (Sales VAT collected minus input VAT for recorded documents)
  const vatPayableHead = accounts.find(a => a.code === '2120');
  const vatNet = (vatPayableHead?.openingBalance || 0) + 
    salesInvoices.filter(i => i.isRecorded !== false).reduce((s, i) => s + i.totalVat, 0) - 
    purchaseInvoices.filter(p => p.isRecorded !== false).reduce((s, p) => s + p.totalVat, 0);

  return (
    <div className="space-y-6">
      {/* Top Banner with Company Info & Compliance */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 rounded-2xl p-6 text-white shadow-lg border border-slate-700/60 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-start space-x-4">
          <FinTrixLogo size="md" variant="light" showSubtitle={false} className="shrink-0 hidden sm:flex pt-0.5" />
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-emerald-400 text-xs font-semibold tracking-wider uppercase mb-1">
              <Building2 className="w-4 h-4 shrink-0" />
              <span>FinTrix-Accounts Management System</span>
              <span>•</span>
              <span>NBR VAT Mushak 6.3 Ready</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
              {company.companyName}
            </h1>
            <p className="text-sm text-slate-300 mt-1 max-w-xl">
              {company.address}, {company.city} | BIN: <span className="text-emerald-300 font-mono font-semibold">{company.binNumber}</span> | TIN: <span className="text-slate-200 font-mono">{company.tinNumber}</span>
            </p>
          </div>
        </div>

        <div className="bg-white/10 backdrop-blur-md px-4 py-3 rounded-xl border border-white/10 flex items-center space-x-4 shrink-0">
          <div>
            <div className="text-[11px] text-slate-300 uppercase tracking-wider font-medium">Active Financial Year</div>
            <div className="text-sm font-bold text-white flex items-center space-x-1.5 mt-0.5">
              <Calendar className="w-3.5 h-3.5 text-emerald-400" />
              <span>{activeFY?.name || 'FY 2025-2026'}</span>
            </div>
            <div className="text-[11px] text-emerald-300 mt-0.5 flex items-center">
              <CheckCircle2 className="w-3 h-3 text-emerald-400 mr-1.5" />
              Book Status: Open for Postings
            </div>
          </div>
        </div>
      </div>

      {/* Quick Action Shortcuts Strip */}
      <div className="bg-white px-4 py-3 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <ReceiptText className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-slate-800 whitespace-nowrap">
            Quick Entries
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('money_receipt')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors shadow-2xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Money Receipt (MR)</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('vouchers')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition-colors border border-slate-200/90 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
            <span>New Voucher</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('sales_invoice')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition-colors border border-slate-200/90 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Receipt className="w-3.5 h-3.5 text-slate-500" />
            <span>Sales Invoice (Mushak 6.3)</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('receivable_summary')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition-colors border border-slate-200/90 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowDownLeft className="w-3.5 h-3.5 text-slate-500" />
            <span>Receivables</span>
          </button>
        </div>
      </div>

      {/* 4 Primary Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Cash & Bank Liquidity */}
        <button
          type="button"
          onClick={() => onNavigate('bank_list')}
          className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs hover:border-emerald-300 hover:shadow-sm transition-all duration-150 text-left cursor-pointer group flex flex-col justify-between min-w-0"
        >
          <div className="flex items-center justify-between gap-2 mb-3 min-h-[32px]">
            <span className="text-xs font-semibold text-slate-600 leading-snug">
              Cash &amp; Bank Balance
            </span>
            <div className="w-7 h-7 bg-emerald-50 border border-emerald-100 text-emerald-600 rounded-lg flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Landmark className="w-3.5 h-3.5" />
            </div>
          </div>
          <div
            className="flex items-baseline gap-1 min-w-0"
            title={formatBDT(totalCashBank, { system: company.numberingSystem, symbol: company.currencySymbol })}
          >
            <span className="text-sm font-semibold text-slate-400 shrink-0">
              {totalCashBank < 0 ? `-${company.currencySymbol || '৳'}` : (company.currencySymbol || '৳')}
            </span>
            <span className="text-lg xl:text-[21px] font-extrabold text-slate-900 tabular-nums tracking-tight whitespace-nowrap truncate">
              {formatBDT(Math.abs(totalCashBank), { system: company.numberingSystem, showSymbol: false })}
            </span>
          </div>
          <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-emerald-700 font-medium inline-flex items-center gap-1 min-w-0">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
              <span>{cashAndBankAccounts.length} Cash &amp; Bank Heads</span>
            </span>
          </div>
        </button>

        {/* Accounts Receivable */}
        <button
          type="button"
          onClick={() => onNavigate('receivable_summary')}
          className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs hover:border-blue-300 hover:shadow-sm transition-all duration-150 text-left cursor-pointer group flex flex-col justify-between min-w-0"
        >
          <div className="flex items-center justify-between gap-2 mb-3 min-h-[32px]">
            <span className="text-xs font-semibold text-slate-600 leading-snug">
              Accounts Receivable (AR)
            </span>
            <div className="w-7 h-7 bg-blue-50 border border-blue-100 text-blue-600 rounded-lg flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <ArrowDownLeft className="w-3.5 h-3.5" />
            </div>
          </div>
          <div
            className="flex items-baseline gap-1 min-w-0"
            title={formatBDT(totalReceivables, { system: company.numberingSystem, symbol: company.currencySymbol })}
          >
            <span className="text-sm font-semibold text-slate-400 shrink-0">
              {totalReceivables < 0 ? `-${company.currencySymbol || '৳'}` : (company.currencySymbol || '৳')}
            </span>
            <span className="text-lg xl:text-[21px] font-extrabold text-slate-900 tabular-nums tracking-tight whitespace-nowrap truncate">
              {formatBDT(Math.abs(totalReceivables), { system: company.numberingSystem, showSymbol: false })}
            </span>
          </div>
          <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-blue-700 font-medium">Customer outstanding</span>
          </div>
        </button>

        {/* Accounts Payable */}
        <button
          type="button"
          onClick={() => onNavigate('payable_summary')}
          className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs hover:border-rose-300 hover:shadow-sm transition-all duration-150 text-left cursor-pointer group flex flex-col justify-between min-w-0"
        >
          <div className="flex items-center justify-between gap-2 mb-3 min-h-[32px]">
            <span className="text-xs font-semibold text-slate-600 leading-snug">
              Accounts Payable (AP)
            </span>
            <div className="w-7 h-7 bg-rose-50 border border-rose-100 text-rose-600 rounded-lg flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <ArrowUpRight className="w-3.5 h-3.5" />
            </div>
          </div>
          <div
            className="flex items-baseline gap-1 min-w-0"
            title={formatBDT(totalPayables, { system: company.numberingSystem, symbol: company.currencySymbol })}
          >
            <span className="text-sm font-semibold text-slate-400 shrink-0">
              {totalPayables < 0 ? `-${company.currencySymbol || '৳'}` : (company.currencySymbol || '৳')}
            </span>
            <span className="text-lg xl:text-[21px] font-extrabold text-slate-900 tabular-nums tracking-tight whitespace-nowrap truncate">
              {formatBDT(Math.abs(totalPayables), { system: company.numberingSystem, showSymbol: false })}
            </span>
          </div>
          <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-rose-700 font-medium">Vendor trade payables</span>
          </div>
        </button>

        {/* Net Profit / Margin */}
        <button
          type="button"
          onClick={() => onNavigate('pnl')}
          className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs hover:border-violet-300 hover:shadow-sm transition-all duration-150 text-left cursor-pointer group flex flex-col justify-between min-w-0"
        >
          <div className="flex items-center justify-between gap-2 mb-3 min-h-[32px]">
            <span className="text-xs font-semibold text-slate-600 leading-snug">
              Net Profit (Active FY)
            </span>
            <div className="w-7 h-7 bg-violet-50 border border-violet-100 text-violet-600 rounded-lg flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div
            className="flex items-baseline gap-1 min-w-0"
            title={formatBDT(pnl.netProfit, { system: company.numberingSystem, symbol: company.currencySymbol })}
          >
            <span className={`text-sm font-semibold shrink-0 ${pnl.netProfit >= 0 ? 'text-emerald-600/80' : 'text-rose-500'}`}>
              {pnl.netProfit < 0 ? `-${company.currencySymbol || '৳'}` : (company.currencySymbol || '৳')}
            </span>
            <span className={`text-lg xl:text-[21px] font-extrabold tabular-nums tracking-tight whitespace-nowrap truncate ${pnl.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
              {formatBDT(Math.abs(pnl.netProfit), { system: company.numberingSystem, showSymbol: false })}
            </span>
          </div>
          <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-600 font-medium">
              Gross Margin:{' '}
              <span className="font-bold text-slate-900 tabular-nums">
                {pnl.totalRevenue > 0 ? ((pnl.grossProfit / pnl.totalRevenue) * 100).toFixed(1) : 0}%
              </span>
            </span>
          </div>
        </button>
      </div>

      {/* Monthly Cashflow Trend Chart across the Active Financial Year */}
      <MonthlyCashflowChart
        company={company}
        activeFY={activeFY}
        accounts={accounts}
        vouchers={vouchers}
        onNavigate={onNavigate}
      />

      {/* Middle Row: Bank Accounts Overview + NBR Tax / VAT card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Cash & Bank Liquidity Accounts from Chart of Accounts */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200/90 shadow-2xs p-5 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Cash &amp; Bank Liquidity Accounts</h2>
              <p className="text-xs text-slate-500">Real-time balances from Chart of Accounts (তরল সম্পদ ও হিসাব)</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('coa')}
              className="text-xs text-emerald-600 hover:text-emerald-700 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Chart of Accounts &rarr;
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            {cashAndBankAccounts.map((acc) => {
              const accVoucherNet = vouchers.reduce((accSum, v) => {
                const entryDebit = v.entries.filter((e) => e.accountId === acc.id).reduce((s, e) => s + e.debit, 0);
                const entryCredit = v.entries.filter((e) => e.accountId === acc.id).reduce((s, e) => s + e.credit, 0);
                return accSum + (entryDebit - entryCredit);
              }, 0);
              const initial = acc.openingType === 'debit' ? acc.openingBalance : -acc.openingBalance;
              const currentBal = initial + accVoucherNet;

              return (
                <div key={acc.id} className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-slate-50 transition flex flex-col justify-between min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-800 truncate">{acc.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        Code: {acc.code} · Liquid Head
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-200/80 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 whitespace-nowrap">Book Balance</span>
                    <span className={`text-sm font-bold tabular-nums whitespace-nowrap ${currentBal >= 0 ? 'text-slate-900' : 'text-rose-600'}`}>
                      {formatBDT(currentBal, { system: company.numberingSystem, symbol: company.currencySymbol })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* NBR VAT & Statutory Summary */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-bold text-slate-900">NBR VAT &amp; AIT Compliance</h2>
              <span className="w-8 h-8 bg-amber-50 border border-amber-100 text-amber-700 rounded-lg flex items-center justify-center shrink-0">
                <Receipt className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Mushak collection and withholding tax tracking under National Board of Revenue rules.
            </p>

            <div className="space-y-2.5">
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/70 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-amber-950">Net VAT Payable</div>
                  <div className="text-[11px] text-amber-700">Mushak 6.3 Sales Output VAT</div>
                </div>
                <div className="text-sm font-bold tabular-nums text-amber-900 whitespace-nowrap shrink-0">
                  {formatBDT(vatNet, { system: company.numberingSystem, symbol: company.currencySymbol })}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800">Standard VAT Rate</div>
                  <div className="text-[11px] text-slate-500">NBR standard supply rate</div>
                </div>
                <div className="text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap shrink-0">
                  {company.defaultVatPercent}%
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800">Standard AIT Rate</div>
                  <div className="text-[11px] text-slate-500">Advance Income Tax / TDS</div>
                </div>
                <div className="text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap shrink-0">
                  {company.defaultAitPercent}%
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onNavigate('sales_invoice')}
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold text-center transition-colors cursor-pointer"
            >
              Open Mushak 6.3 Invoicing &rarr;
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
