import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  SlidersHorizontal, 
  Download, 
  Filter, 
  Calendar, 
  Layers, 
  CheckSquare, 
  Square,
  FileSpreadsheet,
  RefreshCw
} from 'lucide-react';
import { Voucher, AccountHead, CompanyProfile, VoucherType, PaymentMode, FinancialYear } from '../../types';
import { formatBDT, formatDateBD } from '../../utils/formatters';
import { ReportFinancialYearBar } from './ReportFinancialYearBar';
import { PdfDownloadButton } from '../PdfDownloadButton';
import { ReportPrintButton } from '../ReportPrintButton';

interface CustomReportGeneratorProps {
  company: CompanyProfile;
  accounts: AccountHead[];
  vouchers: Voucher[];
  activeFY?: FinancialYear;
  financialYears?: FinancialYear[];
  onSelectFY?: (id: string) => void;
}

export const CustomReportGenerator: React.FC<CustomReportGeneratorProps> = ({
  company,
  accounts,
  vouchers,
  activeFY,
  financialYears,
  onSelectFY,
}) => {
  // Report Config State
  const [reportTitle, setReportTitle] = useState('Custom Financial Tracking Statement');
  const [startDate, setStartDate] = useState(activeFY?.startDate || '');
  const [endDate, setEndDate] = useState(activeFY?.endDate || '');
  const [selectedTypes, setSelectedTypes] = useState<VoucherType[]>(['journal', 'payment', 'receipt', 'contra']);
  const [selectedPaymentModes, setSelectedPaymentModes] = useState<string>('all');
  const [selectedAccountCategory, setSelectedAccountCategory] = useState<string>('all');
  const [minAmount, setMinAmount] = useState<string>('');
  const [maxAmount, setMaxAmount] = useState<string>('');
  const [groupBy, setGroupBy] = useState<'none' | 'date' | 'account' | 'type'>('none');

  // Keep date filters aligned with active financial year
  useEffect(() => {
    if (activeFY) {
      setStartDate(activeFY.startDate);
      setEndDate(activeFY.endDate);
    }
  }, [activeFY?.id, activeFY?.startDate, activeFY?.endDate]);

  // Column visibility
  const [visibleCols, setVisibleCols] = useState({
    date: true,
    voucherNo: true,
    type: true,
    account: true,
    party: true,
    mode: true,
    narration: true,
    debit: true,
    credit: true,
  });

  const toggleCol = (col: keyof typeof visibleCols) => {
    setVisibleCols((prev) => ({ ...prev, [col]: !prev[col] }));
  };

  const toggleType = (t: VoucherType) => {
    if (selectedTypes.includes(t)) {
      if (selectedTypes.length <= 1) return;
      setSelectedTypes(selectedTypes.filter((x) => x !== t));
    } else {
      setSelectedTypes([...selectedTypes, t]);
    }
  };

  // Flattened entries for filtering
  const filteredData = useMemo(() => {
    const list: {
      id: string;
      date: string;
      voucherNo: string;
      voucherType: VoucherType;
      paymentMode?: PaymentMode;
      chequeNo?: string;
      partyName?: string;
      accountCode?: string;
      accountName?: string;
      accountCategory?: string;
      narration: string;
      debit: number;
      credit: number;
      amount: number;
    }[] = [];

    for (const v of vouchers) {
      if (!selectedTypes.includes(v.type)) continue;
      if (startDate && v.date < startDate) continue;
      if (endDate && v.date > endDate) continue;
      if (selectedPaymentModes !== 'all' && v.paymentMode !== selectedPaymentModes) continue;

      for (const en of v.entries) {
        const acc = accounts.find((a) => a.id === en.accountId);
        if (selectedAccountCategory !== 'all' && acc?.type !== selectedAccountCategory) continue;

        const maxLine = Math.max(en.debit, en.credit);
        if (minAmount && maxLine < parseFloat(minAmount)) continue;
        if (maxAmount && maxLine > parseFloat(maxAmount)) continue;

        list.push({
          id: `${v.id}-${en.id}`,
          date: v.date,
          voucherNo: v.voucherNo,
          voucherType: v.type,
          paymentMode: v.paymentMode,
          chequeNo: v.chequeNo,
          partyName: v.partyName || en.subLedgerName,
          accountCode: acc?.code || en.accountCode,
          accountName: acc?.name || en.accountName,
          accountCategory: acc?.type,
          narration: en.description || v.narration,
          debit: en.debit,
          credit: en.credit,
          amount: maxLine,
        });
      }
    }

    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [vouchers, accounts, selectedTypes, startDate, endDate, selectedPaymentModes, selectedAccountCategory, minAmount, maxAmount]);

  const totalDebit = filteredData.reduce((s, r) => s + r.debit, 0);
  const totalCredit = filteredData.reduce((s, r) => s + r.credit, 0);

  const printRef = useRef<HTMLDivElement>(null);

  const handleExportCSV = () => {
    const headers = [
      ...(visibleCols.date ? ['Date'] : []),
      ...(visibleCols.voucherNo ? ['Voucher No'] : []),
      ...(visibleCols.type ? ['Type'] : []),
      ...(visibleCols.account ? ['Account Head'] : []),
      ...(visibleCols.party ? ['Party / Payee'] : []),
      ...(visibleCols.mode ? ['Payment Mode'] : []),
      ...(visibleCols.narration ? ['Narration'] : []),
      ...(visibleCols.debit ? ['Debit (BDT)'] : []),
      ...(visibleCols.credit ? ['Credit (BDT)'] : []),
    ];

    const rows = filteredData.map((r) => [
      ...(visibleCols.date ? [r.date] : []),
      ...(visibleCols.voucherNo ? [r.voucherNo] : []),
      ...(visibleCols.type ? [r.voucherType.toUpperCase()] : []),
      ...(visibleCols.account ? [`"${(r.accountCode || '')} - ${(r.accountName || '').replace(/"/g, '""')}"`] : []),
      ...(visibleCols.party ? [`"${(r.partyName || '').replace(/"/g, '""')}"`] : []),
      ...(visibleCols.mode ? [r.paymentMode || ''] : []),
      ...(visibleCols.narration ? [`"${r.narration.replace(/"/g, '""')}"`] : []),
      ...(visibleCols.debit ? [r.debit.toFixed(2)] : []),
      ...(visibleCols.credit ? [r.credit.toFixed(2)] : []),
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Custom_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="no-print bg-white p-6 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-slate-900 flex items-center">
            <SlidersHorizontal className="w-5 h-5 text-indigo-600 mr-2 shrink-0" />
            <span className="truncate">Custom Financial Report Builder (কাস্টম রিপোর্ট প্রস্তুতকারক)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Build bespoke audit statements, filter multi-criteria transactions, toggle columns, and generate printable documents.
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
            fileName={`Custom_Report_${reportTitle || 'Statement'}_${startDate || 'all'}_to_${endDate || 'today'}`}
            orientation="auto"
          />
          <ReportPrintButton
            targetRef={printRef}
            fileName={`Custom_Report_${reportTitle || 'Statement'}_${startDate || 'all'}_to_${endDate || 'today'}`}
            orientation="auto"
            label="Print Statement"
            className="h-9 inline-flex items-center space-x-1.5 px-3.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer whitespace-nowrap shrink-0"
          />
        </div>
      </div>

      {/* Financial Year Scope Controller */}
      <ReportFinancialYearBar
        activeFY={activeFY}
        financialYears={financialYears}
        onSelectFY={onSelectFY}
        mode="range"
        startDate={startDate}
        endDate={endDate}
        onDateChange={(s, e) => {
          setStartDate(s);
          setEndDate(e);
        }}
        reportTitle={reportTitle}
      />

      {/* Filter Builder Options (Hidden on Print) */}
      <div className="no-print bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">Custom Statement Title</label>
            <input
              type="text"
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Account Major Type</label>
            <select
              value={selectedAccountCategory}
              onChange={(e) => setSelectedAccountCategory(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none capitalize font-medium"
            >
              <option value="all">All Accounts (সব হিসাব)</option>
              <option value="asset">Assets (সম্পদ)</option>
              <option value="liability">Liabilities (দায়)</option>
              <option value="equity">Equity (মূলধন)</option>
              <option value="revenue">Revenue (আয়)</option>
              <option value="expense">Expenses (ব্যয়)</option>
            </select>
          </div>
        </div>

        {/* Date & Amount Ranges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Min Amount ৳</label>
            <input
              type="number"
              placeholder="0.00"
              value={minAmount}
              onChange={(e) => setMinAmount(e.target.value)}
              className="w-full text-xs font-mono border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Max Amount ৳</label>
            <input
              type="number"
              placeholder="No limit"
              value={maxAmount}
              onChange={(e) => setMaxAmount(e.target.value)}
              className="w-full text-xs font-mono border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Voucher Types Filter Chips */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Include Voucher Types:</label>
          <div className="flex items-center space-x-2">
            {[
              { id: 'journal', label: 'Journal (JV)' },
              { id: 'payment', label: 'Payment (PV)' },
              { id: 'receipt', label: 'Receipt (RV)' },
              { id: 'contra', label: 'Contra (CV)' },
            ].map((t) => {
              const isChecked = selectedTypes.includes(t.id as VoucherType);
              return (
                <button
                  key={t.id}
                  onClick={() => toggleType(t.id as VoucherType)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 border ${
                    isChecked
                      ? 'bg-indigo-50 text-indigo-800 border-indigo-300'
                      : 'bg-slate-50 text-slate-400 border-slate-200'
                  }`}
                >
                  {isChecked ? <CheckSquare className="w-3.5 h-3.5 text-indigo-600" /> : <Square className="w-3.5 h-3.5" />}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Column Toggles */}
        <div className="pt-2 border-t border-slate-100">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Visible Columns on Statement:</label>
          <div className="flex flex-wrap gap-2 text-xs">
            {Object.entries(visibleCols).map(([colKey, val]) => (
              <button
                key={colKey}
                onClick={() => toggleCol(colKey as any)}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition border capitalize ${
                  val ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-100 text-slate-400 border-slate-200'
                }`}
              >
                {val ? '✓ ' : ''}{colKey}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Printable Custom Report Document */}
      <div ref={printRef} className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 print-container">
        <div className="text-center pb-4 mb-4 border-b-2 border-slate-900">
          <h2 className="text-xl font-black uppercase text-slate-950">{company.legalName || company.companyName}</h2>
          <p className="text-xs text-slate-600">{company.address}, {company.city} | BIN: {company.binNumber}</p>
          <div className="mt-2 inline-block px-4 py-1 bg-indigo-50 border border-indigo-300 rounded text-xs font-black uppercase tracking-wider text-indigo-950">
            {reportTitle}
          </div>
          {activeFY && (
            <div className="mt-1 text-xs font-bold text-slate-800">
              Financial Year: {activeFY.name} ({formatDateBD(activeFY.startDate)} to {formatDateBD(activeFY.endDate)})
            </div>
          )}
          <div className="text-[11px] text-slate-500 mt-1 font-mono">
            Filter Period: {startDate ? formatDateBD(startDate) : 'All Records'} to {endDate ? formatDateBD(endDate) : 'Today'}
          </div>
        </div>

        <table className="w-full text-left text-xs border-collapse border border-slate-300 mb-4">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-700 uppercase tracking-wider text-[11px]">
              {visibleCols.date && <th className="py-2.5 px-3 border-r border-slate-300 w-24">Date</th>}
              {visibleCols.voucherNo && <th className="py-2.5 px-3 border-r border-slate-300 w-28">Voucher #</th>}
              {visibleCols.type && <th className="py-2.5 px-3 border-r border-slate-300 w-16 text-center">Type</th>}
              {visibleCols.account && <th className="py-2.5 px-3 border-r border-slate-300">Account Head</th>}
              {visibleCols.party && <th className="py-2.5 px-3 border-r border-slate-300">Party</th>}
              {visibleCols.mode && <th className="py-2.5 px-3 border-r border-slate-300 w-24">Mode</th>}
              {visibleCols.narration && <th className="py-2.5 px-3 border-r border-slate-300">Narration</th>}
              {visibleCols.debit && <th className="py-2.5 px-3 border-r border-slate-300 text-right w-28">Debit ৳</th>}
              {visibleCols.credit && <th className="py-2.5 px-3 text-right w-28">Credit ৳</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filteredData.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-8 text-center text-slate-400">
                  No records match your custom report parameters.
                </td>
              </tr>
            ) : (
              filteredData.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/50">
                  {visibleCols.date && (
                    <td className="py-2 px-3 border-r border-slate-200 font-mono text-slate-600 whitespace-nowrap">
                      {formatDateBD(row.date)}
                    </td>
                  )}
                  {visibleCols.voucherNo && (
                    <td className="py-2 px-3 border-r border-slate-200 font-mono font-bold text-slate-900">
                      {row.voucherNo}
                    </td>
                  )}
                  {visibleCols.type && (
                    <td className="py-2 px-3 border-r border-slate-200 text-center font-bold text-[10px] uppercase text-slate-600">
                      {row.voucherType}
                    </td>
                  )}
                  {visibleCols.account && (
                    <td className="py-2 px-3 border-r border-slate-200 font-semibold text-slate-900">
                      <span className="font-mono text-slate-500 mr-1.5">{row.accountCode}</span>
                      {row.accountName}
                    </td>
                  )}
                  {visibleCols.party && (
                    <td className="py-2 px-3 border-r border-slate-200 text-slate-800">
                      {row.partyName || '-'}
                    </td>
                  )}
                  {visibleCols.mode && (
                    <td className="py-2 px-3 border-r border-slate-200 uppercase text-[10px] font-semibold text-slate-600">
                      {row.paymentMode || '-'}
                    </td>
                  )}
                  {visibleCols.narration && (
                    <td className="py-2 px-3 border-r border-slate-200 text-slate-600 truncate max-w-xs">
                      {row.narration}
                    </td>
                  )}
                  {visibleCols.debit && (
                    <td className="py-2 px-3 border-r border-slate-200 text-right font-mono font-bold text-emerald-800">
                      {row.debit > 0 ? formatBDT(row.debit, { showSymbol: false, system: company.numberingSystem }) : '-'}
                    </td>
                  )}
                  {visibleCols.credit && (
                    <td className="py-2 px-3 text-right font-mono font-bold text-rose-800">
                      {row.credit > 0 ? formatBDT(row.credit, { showSymbol: false, system: company.numberingSystem }) : '-'}
                    </td>
                  )}
                </tr>
              ))
            )}

            {/* Total Row with Accounting Double Line */}
            <tr className="bg-slate-100 font-black border-t-2 border-b-4 border-double border-slate-900 text-sm">
              <td
                colSpan={
                  (visibleCols.date ? 1 : 0) +
                  (visibleCols.voucherNo ? 1 : 0) +
                  (visibleCols.type ? 1 : 0) +
                  (visibleCols.account ? 1 : 0) +
                  (visibleCols.party ? 1 : 0) +
                  (visibleCols.mode ? 1 : 0) +
                  (visibleCols.narration ? 1 : 0)
                }
                className="py-3 px-3 border-r border-slate-300 text-right uppercase text-slate-950 font-bold"
              >
                Custom Report Total ({filteredData.length} records):
              </td>
              {visibleCols.debit && (
                <td className="py-3 px-3 border-r border-slate-300 text-right font-mono text-emerald-950 font-black">
                  {formatBDT(totalDebit, { symbol: company.currencySymbol, system: company.numberingSystem })}
                </td>
              )}
              {visibleCols.credit && (
                <td className="py-3 px-3 text-right font-mono text-rose-950 font-black">
                  {formatBDT(totalCredit, { symbol: company.currencySymbol, system: company.numberingSystem })}
                </td>
              )}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
