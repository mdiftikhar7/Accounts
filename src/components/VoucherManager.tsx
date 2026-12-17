import React, { useState } from 'react';
import { 
  FileSpreadsheet, 
  Plus, 
  Search, 
  Filter, 
  Printer, 
  Eye, 
  Trash2, 
  AlertCircle, 
  CheckCircle2, 
  Calendar, 
  CreditCard, 
  Building, 
  User, 
  ArrowRightLeft,
  Landmark
} from 'lucide-react';
import { 
  Voucher, 
  VoucherType, 
  VoucherEntry, 
  AccountHead, 
  Customer, 
  Vendor, 
  Employee, 
  CompanyProfile,
  FinancialYear,
  BankBranch,
  SalesInvoice,
  PurchaseInvoice
} from '../types';
import { formatBDT, formatDateBD, getLocalDateISO } from '../utils/formatters';
import { AccountHeadSearchSelect } from './AccountHeadSearchSelect';

interface VoucherManagerProps {
  company: CompanyProfile;
  activeFY: FinancialYear | undefined;
  vouchers: Voucher[];
  accounts: AccountHead[];
  bankBranches: BankBranch[];
  customers: Customer[];
  vendors: Vendor[];
  employees: Employee[];
  salesInvoices?: SalesInvoice[];
  purchaseInvoices?: PurchaseInvoice[];
  onSaveVouchers: (updated: Voucher[]) => void;
  onViewPrintVoucher: (v: Voucher) => void;
  initialOpenModal?: boolean;
}

export const VoucherManager: React.FC<VoucherManagerProps> = ({
  company,
  activeFY,
  vouchers,
  accounts,
  bankBranches = [],
  customers,
  vendors,
  employees,
  salesInvoices = [],
  purchaseInvoices = [],
  onSaveVouchers,
  onViewPrintVoucher,
  initialOpenModal = false,
}) => {
  const [activeTab, setActiveTab] = useState<'all' | VoucherType>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [accountFilterId, setAccountFilterId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showAddModal, setShowAddModal] = useState(initialOpenModal);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'manual' | 'auto'>('all');
  const [deletingVoucher, setDeletingVoucher] = useState<{ id: string; no: string } | null>(null);

  const selectableAccounts = accounts.filter(
    (a) => a.code !== '3200' && !a.name.toLowerCase().includes('retained earnings')
  );

  // Form State
  const [vType, setVType] = useState<VoucherType>('payment');
  const [vDate, setVDate] = useState(() => getLocalDateISO());
  const [referenceNo, setReferenceNo] = useState('');
  const [chequeNo, setChequeNo] = useState('');
  const [chequeDate, setChequeDate] = useState('');
  const [chequeType, setChequeType] = useState<'ac_payee' | 'bearer'>('ac_payee');
  const [bankName, setBankName] = useState('');
  const [branchName, setBranchName] = useState('');
  const [routingNo, setRoutingNo] = useState('');
  const [partyType, setPartyType] = useState<'customer' | 'vendor' | 'employee' | 'other'>('vendor');
  const [partyId, setPartyId] = useState('');
  const [partyName, setPartyName] = useState('');
  const [selectedSettleDocId, setSelectedSettleDocId] = useState('');
  const [settledDocs, setSettledDocs] = useState<
    { docId: string; docNo: string; date: string; dueAmount: number; settleAmount: number }[]
  >([]);
  const [narration, setNarration] = useState('');
  const [entries, setEntries] = useState<VoucherEntry[]>([
    { id: '1', accountId: '', debit: 0, credit: 0, description: '' },
    { id: '2', accountId: '', debit: 0, credit: 0, description: '' },
  ]);
  const [formError, setFormError] = useState('');

  // Auto-generate voucher number
  const generateVoucherNo = (type: VoucherType) => {
    const prefixMap = {
      journal: 'JV',
      payment: 'PV',
      receipt: 'RV',
      contra: 'CV',
    };
    const prefix = prefixMap[type];
    const yearMatch = /^(\d{4})/.exec(vDate || '');
    const yearStr = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
    const existingCount = vouchers.filter((v) => v.type === type).length;
    const nextSeq = String(existingCount + 1).padStart(4, '0');
    return `${prefix}-${yearStr}-${nextSeq}`;
  };

  // Pre-populate sensible starter rows based on voucher type
  const handleOpenAdd = (type?: VoucherType) => {
    const selectedType = type || (activeTab === 'all' ? 'payment' : activeTab);
    setVType(selectedType);
    const localToday = getLocalDateISO();
    setVDate(localToday);
    setReferenceNo('');
    
    setChequeNo('');
    setChequeDate(localToday);
    setChequeType('ac_payee');
    setPartyType(selectedType === 'receipt' ? 'customer' : 'vendor');
    setPartyId('');
    setPartyName('');
    setSelectedSettleDocId('');
    setSettledDocs([]);
    setNarration('');

    const defaultBankAcc = accounts.find((a) => a.isBankOrCash && a.code.startsWith('112')) || accounts.find((a) => a.isBankOrCash);
    const defaultCashAcc = accounts.find((a) => a.code === '1110') || accounts.find((a) => a.isBankOrCash);

    if (selectedType === 'contra') {
      setEntries([
        { id: '1', accountId: defaultCashAcc?.id || '', accountCode: defaultCashAcc?.code, accountName: defaultCashAcc?.name, debit: 0, credit: 0 },
        { id: '2', accountId: defaultBankAcc?.id || '', accountCode: defaultBankAcc?.code, accountName: defaultBankAcc?.name, debit: 0, credit: 0 },
      ]);
    } else if (selectedType === 'receipt') {
      const debtorAcc = accounts.find((a) => a.code === '1130') || accounts.find((a) => a.type === 'asset');
      setEntries([
        { id: '1', accountId: defaultBankAcc?.id || '', accountCode: defaultBankAcc?.code, accountName: defaultBankAcc?.name, debit: 0, credit: 0 },
        { id: '2', accountId: debtorAcc?.id || '', accountCode: debtorAcc?.code, accountName: debtorAcc?.name, debit: 0, credit: 0 },
      ]);
    } else if (selectedType === 'payment') {
      const apAcc = accounts.find((a) => a.code === '2110') || accounts.find((a) => a.type === 'expense');
      setEntries([
        { id: '1', accountId: apAcc?.id || '', accountCode: apAcc?.code, accountName: apAcc?.name, debit: 0, credit: 0 },
        { id: '2', accountId: defaultBankAcc?.id || '', accountCode: defaultBankAcc?.code, accountName: defaultBankAcc?.name, debit: 0, credit: 0 },
      ]);
    } else {
      setEntries([
        { id: '1', accountId: '', debit: 0, credit: 0 },
        { id: '2', accountId: '', debit: 0, credit: 0 },
      ]);
    }

    setFormError('');
    setShowAddModal(true);
  };

  const handleAddEntryRow = () => {
    setEntries([
      ...entries,
      { id: String(Date.now()), accountId: '', debit: 0, credit: 0, description: '' },
    ]);
  };

  const handleRemoveEntryRow = (idx: number) => {
    if (entries.length <= 2) {
      setFormError('A voucher must have at least 2 entries for double-entry accounting.');
      return;
    }
    setEntries(entries.filter((_, i) => i !== idx));
  };

  const handleEntryChange = (idx: number, field: keyof VoucherEntry, val: any) => {
    const updated = [...entries];
    const item = { ...updated[idx], [field]: val };

    if (field === 'accountId') {
      const acc = accounts.find((a) => a.id === val);
      if (acc) {
        item.accountCode = acc.code;
        item.accountName = acc.name;
      }
    }

    updated[idx] = item;
    setEntries(updated);
  };

  const totalDebit = entries.reduce((s, e) => s + (Number(e.debit) || 0), 0);
  const totalCredit = entries.reduce((s, e) => s + (Number(e.credit) || 0), 0);
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.01 && totalDebit > 0;

  const handleSubmitVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBalanced) {
      setFormError(`Debit (${totalDebit.toFixed(2)}) must equal Credit (${totalCredit.toFixed(2)}) before saving!`);
      return;
    }

    // Check account selection
    const missingAccount = entries.some((e) => !e.accountId);
    if (missingAccount) {
      setFormError('Please select a valid Account Head for all transaction lines.');
      return;
    }

    const finalVoucherNo = generateVoucherNo(vType);
    const voucherId = `vch-${Date.now()}`;

    const newVoucher: Voucher = {
      id: voucherId,
      voucherNo: finalVoucherNo,
      type: vType,
      date: vDate,
      referenceNo: referenceNo || undefined,
      partyType,
      partyId: partyId || undefined,
      partyName: partyName || undefined,
      narration: narration || `Transaction recorded under ${finalVoucherNo}`,
      entries: entries.map((en, idx) => {
        const acc = accounts.find((a) => a.id === en.accountId);
        const code = acc?.code || '';
        const name = (acc?.name || '').toLowerCase();
        const isOffsetAccount =
          acc?.isBankOrCash ||
          code === '1110' ||
          code === '1115' ||
          /^112\d/.test(code) ||
          code === '1150' ||
          code === '2120' ||
          code === '2130' ||
          code === '2140' ||
          (partyType === 'customer' && code.startsWith('4')) ||
          name.includes('vat payable') ||
          name.includes('tds') ||
          name.includes('vds');
        const attachPartySubLedger = Boolean(partyId) && !isOffsetAccount;
        return {
          ...en,
          id: `ve-${voucherId}-${idx}`,
          accountName: acc?.name,
          accountCode: acc?.code,
          debit: Number(en.debit) || 0,
          credit: Number(en.credit) || 0,
          subLedgerId: attachPartySubLedger ? partyId : undefined,
          subLedgerName: attachPartySubLedger ? partyName || undefined : undefined,
          subLedgerType: attachPartySubLedger ? (partyType as any) : null,
        };
      }),
      totalAmount: totalDebit,
      preparedBy: 'Accounts Executive',
      checkedBy: 'Manager Accounts',
      approvedBy: 'Director / CFO',
      financialYearId: activeFY?.id || 'fy-current',
      settledDocs:
        settledDocs.length > 0
          ? settledDocs
              .filter((d) => (Number(d.settleAmount) || 0) > 0)
              .map((d) => ({ docId: d.docId, docNo: d.docNo, amount: Number(d.settleAmount) || 0 }))
          : undefined,
      createdAt: new Date().toISOString(),
    };

    onSaveVouchers([newVoucher, ...vouchers]);
    setShowAddModal(false);
  };

  const applySettlementAllocations = (
    nextList: { docId: string; docNo: string; date: string; dueAmount: number; settleAmount: number }[]
  ) => {
    setSettledDocs(nextList);
    const totalSettle = Math.round(nextList.reduce((s, d) => s + (Number(d.settleAmount) || 0), 0) * 100) / 100;
    const docNos = nextList.map((d) => d.docNo).join(', ');

    if (nextList.length === 0) {
      setReferenceNo('');
      setNarration('');
      if (entries.length >= 2) {
        const next = [...entries];
        next[0] = { ...next[0], debit: 0, credit: 0, description: '' };
        next[1] = { ...next[1], debit: 0, credit: 0, description: '' };
        setEntries(next);
      }
      return;
    }

    setReferenceNo(docNos);
    if (partyType === 'vendor') {
      setNarration(
        nextList.length === 1
          ? `Payment to ${partyName} against Purchase Invoice #${nextList[0].docNo}`
          : `Payment to ${partyName} against Purchase Invoices (${nextList.length}): ${docNos}`
      );
      if (entries.length >= 2) {
        const next = [...entries];
        next[0] = { ...next[0], debit: totalSettle, credit: 0, description: `Settlement of ${docNos}` };
        next[1] = { ...next[1], debit: 0, credit: totalSettle, description: `Paid against ${docNos}` };
        setEntries(next);
      }
    } else if (partyType === 'customer') {
      setNarration(
        nextList.length === 1
          ? `Received from ${partyName} against Sales Invoice #${nextList[0].docNo}`
          : `Received from ${partyName} against Sales Invoices (${nextList.length}): ${docNos}`
      );
      if (entries.length >= 2) {
        const next = [...entries];
        next[0] = { ...next[0], debit: totalSettle, credit: 0, description: `Collection against ${docNos}` };
        next[1] = { ...next[1], debit: 0, credit: totalSettle, description: `Settlement of ${docNos}` };
        setEntries(next);
      }
    }
  };

  const isAutoVoucher = (v: Voucher) => {
    return (
      v.sourceType === 'sales_invoice' ||
      v.sourceType === 'purchase_invoice' ||
      v.sourceType === 'money_receipt' ||
      v.voucherNo.startsWith('JV-INV-') ||
      v.voucherNo.startsWith('RV-INV-') ||
      v.voucherNo.startsWith('JV-BILL-') ||
      v.voucherNo.startsWith('PV-BILL-') ||
      v.voucherNo.startsWith('RV-MR-')
    );
  };

  const getSourceBadge = (v: Voucher) => {
    if (v.sourceType === 'sales_invoice' || v.voucherNo.startsWith('JV-INV-') || v.voucherNo.startsWith('RV-INV-')) {
      return { text: 'Sales Invoice', color: 'bg-purple-50 text-purple-700 border-purple-200' };
    }
    if (v.sourceType === 'purchase_invoice' || v.voucherNo.startsWith('JV-BILL-') || v.voucherNo.startsWith('PV-BILL-')) {
      return { text: 'Purchase Bill', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
    }
    if (v.sourceType === 'money_receipt' || v.voucherNo.startsWith('RV-MR-')) {
      return { text: 'Money Receipt', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    }
    return null;
  };

  // Filter vouchers
  const filtered = vouchers.filter((v) => {
    const matchType = activeTab === 'all' || v.type === activeTab;
    const isAuto = isAutoVoucher(v);
    const matchSource =
      sourceFilter === 'all' ||
      (sourceFilter === 'auto' && isAuto) ||
      (sourceFilter === 'manual' && !isAuto);

    const q = searchTerm.trim().toLowerCase();
    const matchSearch =
      !q ||
      v.voucherNo.toLowerCase().includes(q) ||
      (v.partyName && v.partyName.toLowerCase().includes(q)) ||
      (v.referenceNo && v.referenceNo.toLowerCase().includes(q)) ||
      v.narration.toLowerCase().includes(q) ||
      v.entries.some(
        (en) =>
          (en.accountName && en.accountName.toLowerCase().includes(q)) ||
          (en.accountCode && en.accountCode.toLowerCase().includes(q)) ||
          (en.description && en.description.toLowerCase().includes(q))
      );
    const matchAccount =
      !accountFilterId || v.entries.some((en) => en.accountId === accountFilterId);
    const matchStart = !startDate || v.date >= startDate;
    const matchEnd = !endDate || v.date <= endDate;
    return matchType && matchSource && matchSearch && matchAccount && matchStart && matchEnd;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600 mr-2" />
            Voucher Transactions (ভাউচার এন্ট্রি)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Standard double-entry vouchers: Journal (জাবেদা), Payment (পরিশোধ), Receipt (প্রাপ্তি), and Contra (বিপরীত).
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => handleOpenAdd('journal')}
            className="px-3 py-1.5 bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 rounded-lg text-xs font-bold transition"
          >
            + JV
          </button>
          <button
            onClick={() => handleOpenAdd('payment')}
            className="px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 rounded-lg text-xs font-bold transition"
          >
            + PV
          </button>
          <button
            onClick={() => handleOpenAdd('receipt')}
            className="px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-bold transition"
          >
            + RV
          </button>
          <button
            onClick={() => handleOpenAdd('contra')}
            className="px-3 py-1.5 bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 rounded-lg text-xs font-bold transition"
          >
            + CV
          </button>
        </div>
      </div>

      {/* Tabs and Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        {/* Type Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
          {[
            { id: 'all', label: `All Vouchers (${vouchers.length})` },
            { id: 'journal', label: `Journal Voucher - JV (${vouchers.filter(v => v.type === 'journal').length})` },
            { id: 'payment', label: `Payment Voucher - PV (${vouchers.filter(v => v.type === 'payment').length})` },
            { id: 'receipt', label: `Receipt Voucher - RV (${vouchers.filter(v => v.type === 'receipt').length})` },
            { id: 'contra', label: `Contra Voucher - CV (${vouchers.filter(v => v.type === 'contra').length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                activeTab === tab.id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Filter Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-1">
          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search Voucher #, Account Head, Party, Narration..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-[34px] pl-9 pr-3 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-4">
            <AccountHeadSearchSelect
              accounts={accounts}
              value={accountFilterId}
              onChange={setAccountFilterId}
              placeholder="Filter by Account Head (Name / Code)..."
              emptyOptionLabel="All Account Heads"
              allowClear
              className="w-full [&>button]:h-[34px] [&>button]:rounded-lg [&>button]:px-3"
            />
          </div>

          <div className="lg:col-span-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full h-[34px] px-3 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              placeholder="From Date"
            />
          </div>

          <div className="lg:col-span-2">
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full h-[34px] px-3 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              placeholder="To Date"
            />
          </div>
        </div>

        {/* Entry Source Filter Strip */}
        <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center flex-wrap gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase mr-1">Source:</span>
            <button
              type="button"
              onClick={() => setSourceFilter('all')}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
                sourceFilter === 'all'
                  ? 'bg-slate-900 text-white font-bold'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Vouchers ({vouchers.length})
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter('auto')}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition flex items-center space-x-1 ${
                sourceFilter === 'auto'
                  ? 'bg-purple-700 text-white font-bold shadow-2xs'
                  : 'bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200'
              }`}
            >
              <span>Auto-Journals (Sales, Bills, Receipts)</span>
              <span className="text-[10px] opacity-80">
                ({vouchers.filter(isAutoVoucher).length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter('manual')}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
                sourceFilter === 'manual'
                  ? 'bg-emerald-700 text-white font-bold'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Manual Postings ({vouchers.filter((v) => !isAutoVoucher(v)).length})
            </button>
          </div>

          <span className="text-[11px] text-slate-400">
            Showing {filtered.length} vouchers
          </span>
        </div>
      </div>

      {/* Vouchers Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <th className="py-3 px-3.5 w-28 text-left whitespace-nowrap">Date</th>
                <th className="py-3 px-3.5 w-40 text-left whitespace-nowrap">Voucher No</th>
                <th className="py-3 px-3 w-24 text-center whitespace-nowrap">Type</th>
                <th className="py-3 px-3.5 min-w-[150px] text-left whitespace-nowrap">Party / Payee</th>
                <th className="py-3 px-3.5 min-w-[190px] text-left whitespace-nowrap">Narration &amp; Mode</th>
                <th className="py-3 px-3.5 w-36 text-right whitespace-nowrap">Total Amount</th>
                <th className="py-3 px-3 w-24 text-center whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="font-semibold text-slate-600">No Vouchers Recorded</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Click &quot;+ Record Financial Voucher&quot; above to post your first Journal, Payment, Receipt, or Contra voucher.
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((v) => {
                  const autoBadge = getSourceBadge(v);

                  return (
                    <tr key={v.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-3.5 font-medium text-slate-600 whitespace-nowrap">
                        {formatDateBD(v.date)}
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">
                          {v.voucherNo}
                        </div>
                        {autoBadge && (
                          <span className={`inline-block mt-0.5 text-[9px] font-bold px-1.5 py-0.2 rounded border ${autoBadge.color}`}>
                            Auto: {autoBadge.text}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                            v.type === 'journal'
                              ? 'bg-purple-100 text-purple-800 border-purple-200'
                              : v.type === 'payment'
                              ? 'bg-rose-100 text-rose-800 border-rose-200'
                              : v.type === 'receipt'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                              : 'bg-amber-100 text-amber-800 border-amber-200'
                          }`}
                        >
                          {v.type}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 font-semibold text-slate-800 max-w-[200px] truncate" title={v.partyName || '-'}>
                        {v.partyName || '-'}
                      </td>
                      <td className="py-3 px-3.5 max-w-[260px]">
                        <div className="text-slate-700 truncate" title={v.narration}>
                          {v.narration}
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-900 text-sm whitespace-nowrap">
                        {formatBDT(v.totalAmount, { system: company.numberingSystem, symbol: company.currencySymbol })}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => onViewPrintVoucher(v)}
                            className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-slate-100 rounded transition"
                            title="View / Print Voucher"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeletingVoucher({ id: v.id, no: v.voucherNo })}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded transition"
                            title="Delete Voucher"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Voucher Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full p-6 border border-slate-200 my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600 mr-2" />
                Record New Financial Voucher
              </h3>
              <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded">
                Auto-No: {generateVoucherNo(vType)}
              </span>
            </div>

            <form onSubmit={handleSubmitVoucher} className="space-y-4">
              {/* Type, Date, Reference - Perfectly Aligned Row */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-4 flex flex-col justify-end">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 h-4 truncate">
                    Voucher Type
                  </label>
                  <select
                    value={vType}
                    onChange={(e) => handleOpenAdd(e.target.value as VoucherType)}
                    className="h-10 w-full text-xs font-bold border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none uppercase bg-white"
                  >
                    <option value="journal">Journal Voucher (JV)</option>
                    <option value="payment">Payment Voucher (PV)</option>
                    <option value="receipt">Receipt Voucher (RV)</option>
                    <option value="contra">Contra Voucher (CV)</option>
                  </select>
                </div>

                <div className="sm:col-span-4 flex flex-col justify-end">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 h-4 truncate">
                    Posting Date
                  </label>
                  <input
                    type="date"
                    required
                    value={vDate}
                    onChange={(e) => setVDate(e.target.value)}
                    className="h-10 w-full text-xs border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none font-medium bg-white"
                  />
                </div>

                <div className="sm:col-span-4 flex flex-col justify-end">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 h-4 truncate">
                    Reference / MR #
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. MR-0091, BILL-44"
                    value={referenceNo}
                    onChange={(e) => setReferenceNo(e.target.value)}
                    className="h-10 w-full text-xs border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                  />
                </div>
              </div>

              {/* Party Selection (For PV, RV, JV) */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-4 flex flex-col justify-end">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 h-4 truncate">
                    Party / Sub-Ledger Type
                  </label>
                  <select
                    value={partyType}
                    onChange={(e) => {
                      const pt = e.target.value as any;
                      setPartyType(pt);
                      setPartyId('');
                      setPartyName('');
                      setSelectedSettleDocId('');
                      setSettledDocs([]);
                    }}
                    className="h-10 w-full text-xs border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none capitalize bg-white font-medium"
                  >
                    <option value="vendor">Vendor (সরবরাহকারী)</option>
                    <option value="customer">Customer (গ্রাহক)</option>
                    <option value="employee">Employee (কর্মকর্তা/কর্মচারী)</option>
                    <option value="other">Other / Direct Expense</option>
                  </select>
                </div>

                <div className="sm:col-span-8 flex flex-col justify-end">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 h-4 truncate">
                    Select Party / Name
                  </label>
                  {partyType === 'customer' ? (
                    <select
                      value={partyId}
                      onChange={(e) => {
                        const cust = customers.find((c) => c.id === e.target.value);
                        setPartyId(e.target.value);
                        setPartyName(cust?.name || '');
                        setSelectedSettleDocId('');
                        setSettledDocs([]);
                      }}
                      className="h-10 w-full text-xs border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
                    >
                      <option value="">-- Choose Customer --</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} - {c.name} ({c.district})
                        </option>
                      ))}
                    </select>
                  ) : partyType === 'vendor' ? (
                    <select
                      value={partyId}
                      onChange={(e) => {
                        const vend = vendors.find((v) => v.id === e.target.value);
                        setPartyId(e.target.value);
                        setPartyName(vend?.name || '');
                        setSelectedSettleDocId('');
                        setSettledDocs([]);
                      }}
                      className="h-10 w-full text-xs border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
                    >
                      <option value="">-- Choose Vendor --</option>
                      {vendors.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.code} - {v.name}
                        </option>
                      ))}
                    </select>
                  ) : partyType === 'employee' ? (
                    <select
                      value={partyId}
                      onChange={(e) => {
                        const emp = employees.find((em) => em.id === e.target.value);
                        setPartyId(e.target.value);
                        setPartyName(emp?.name || '');
                        setSelectedSettleDocId('');
                        setSettledDocs([]);
                      }}
                      className="h-10 w-full text-xs border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
                    >
                      <option value="">-- Choose Employee --</option>
                      {employees.map((em) => (
                        <option key={em.id} value={em.id}>
                          {em.empId} - {em.name} ({em.designation})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      placeholder="Enter Payee / Recipient Name"
                      value={partyName}
                      onChange={(e) => setPartyName(e.target.value)}
                      className="h-10 w-full text-xs border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                    />
                  )}
                </div>
              </div>

              {/* Optional Multi-Invoice / Bill Settlement Picker */}
              {partyId &&
                ((partyType === 'vendor' && vType === 'payment' && purchaseInvoices.some((b) => b.vendorId === partyId && b.isRecorded !== false && b.dueAmount > 0)) ||
                  (partyType === 'customer' && vType === 'receipt' && salesInvoices.some((i) => i.customerId === partyId && i.isRecorded !== false && i.dueAmount > 0))) && (() => {
                  const isVendor = partyType === 'vendor';
                  const allOutstanding = isVendor
                    ? purchaseInvoices
                        .filter((b) => b.vendorId === partyId && b.isRecorded !== false && b.dueAmount > 0)
                        .map((b) => ({ docId: b.id, docNo: b.billNo, date: b.date, dueAmount: b.dueAmount }))
                    : salesInvoices
                        .filter((i) => i.customerId === partyId && i.isRecorded !== false && i.dueAmount > 0)
                        .map((i) => ({ docId: i.id, docNo: i.invoiceNo, date: i.date, dueAmount: i.dueAmount }));

                  const addedIds = new Set(settledDocs.map((s) => s.docId));
                  const remainingDocs = allOutstanding.filter((d) => !addedIds.has(d.docId));
                  const totalSettledSelected = settledDocs.reduce((s, d) => s + (Number(d.settleAmount) || 0), 0);

                  const handleAddDoc = (docIdToAdd: string) => {
                    const target = remainingDocs.find((d) => d.docId === docIdToAdd);
                    if (!target) return;
                    applySettlementAllocations([
                      ...settledDocs,
                      { ...target, settleAmount: target.dueAmount },
                    ]);
                    setSelectedSettleDocId('');
                  };

                  const handleAddAllRemaining = () => {
                    if (remainingDocs.length === 0) return;
                    applySettlementAllocations([
                      ...settledDocs,
                      ...remainingDocs.map((d) => ({ ...d, settleAmount: d.dueAmount })),
                    ]);
                    setSelectedSettleDocId('');
                  };

                  return (
                    <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-blue-900 shrink-0 flex items-center gap-2">
                          <span>
                            {isVendor ? 'Settle Purchase Invoice (Optional):' : 'Settle Sales Invoice (Optional):'}
                          </span>
                          <span className="text-[10px] font-bold bg-blue-100 text-blue-700 border border-blue-200 px-1.5 py-0.5 rounded">
                            {allOutstanding.length} unpaid
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 flex-1">
                          <select
                            value={selectedSettleDocId}
                            disabled={remainingDocs.length === 0}
                            onChange={(e) => {
                              const docId = e.target.value;
                              if (docId) {
                                handleAddDoc(docId);
                              } else {
                                setSelectedSettleDocId('');
                              }
                            }}
                            className="h-9 flex-1 text-xs font-semibold border border-blue-300 rounded-lg px-2.5 bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                          >
                            <option value="">
                              {remainingDocs.length === 0
                                ? '-- All unpaid invoices added --'
                                : settledDocs.length === 0
                                ? '-- On Account / Automatic FIFO Settlement (Pick to Add) --'
                                : `-- + Add Another ${isVendor ? 'Purchase Invoice' : 'Sales Invoice'} (${remainingDocs.length} left) --`}
                            </option>
                            {remainingDocs.map((d) => (
                              <option key={d.docId} value={d.docId}>
                                {d.docNo} ({formatDateBD(d.date)}) — Due: {formatBDT(d.dueAmount, { system: company.numberingSystem, symbol: company.currencySymbol })}
                              </option>
                            ))}
                          </select>

                          {remainingDocs.length > 0 && (
                            <button
                              type="button"
                              onClick={() => handleAddDoc(selectedSettleDocId || remainingDocs[0].docId)}
                              className="h-9 px-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold whitespace-nowrap transition flex items-center gap-1 shadow-2xs"
                              title={`Add next unpaid ${isVendor ? 'purchase invoice' : 'sales invoice'}`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add</span>
                            </button>
                          )}

                          {remainingDocs.length > 1 && (
                            <button
                              type="button"
                              onClick={handleAddAllRemaining}
                              className="h-9 px-2.5 bg-white hover:bg-blue-100 text-blue-700 border border-blue-300 rounded-lg text-xs font-bold whitespace-nowrap transition"
                              title="Add all remaining unpaid invoices"
                            >
                              + Add All ({remainingDocs.length})
                            </button>
                          )}
                        </div>
                      </div>

                      {settledDocs.length > 0 && (
                        <div className="bg-white border border-blue-200 rounded-lg overflow-hidden">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="bg-blue-50/80 border-b border-blue-100 text-[10px] font-bold uppercase text-blue-800 tracking-wider">
                                <th className="py-1.5 px-2.5">{isVendor ? 'Purchase Invoice #' : 'Sales Invoice #'}</th>
                                <th className="py-1.5 px-2.5">Date</th>
                                <th className="py-1.5 px-2.5 text-right">Due Balance</th>
                                <th className="py-1.5 px-2.5 text-right w-36">Settle Amount ({company.currencySymbol})</th>
                                <th className="py-1.5 px-2 text-center w-9"></th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {settledDocs.map((row) => (
                                <tr key={row.docId} className="hover:bg-slate-50/70">
                                  <td className="py-1.5 px-2.5 font-mono font-bold text-slate-900">{row.docNo}</td>
                                  <td className="py-1.5 px-2.5 text-slate-500">{formatDateBD(row.date)}</td>
                                  <td className="py-1.5 px-2.5 text-right font-mono text-slate-600">
                                    {formatBDT(row.dueAmount, { system: company.numberingSystem, symbol: company.currencySymbol })}
                                  </td>
                                  <td className="py-1.5 px-2.5">
                                    <input
                                      type="number"
                                      min="0"
                                      max={row.dueAmount}
                                      step="0.01"
                                      value={row.settleAmount || ''}
                                      onChange={(e) => {
                                        const raw = parseFloat(e.target.value);
                                        const val = Number.isNaN(raw) ? 0 : Math.min(row.dueAmount, Math.max(0, raw));
                                        applySettlementAllocations(
                                          settledDocs.map((d) => (d.docId === row.docId ? { ...d, settleAmount: val } : d))
                                        );
                                      }}
                                      className="w-full h-7 text-xs text-right font-mono font-bold border border-blue-300 rounded px-2 focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                                    />
                                  </td>
                                  <td className="py-1.5 px-2 text-center">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        applySettlementAllocations(settledDocs.filter((d) => d.docId !== row.docId))
                                      }
                                      className="w-6 h-6 inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition"
                                      title="Remove invoice"
                                    >
                                      ✕
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr className="bg-blue-50/50 border-t border-blue-200 font-bold text-blue-950">
                                <td colSpan={3} className="py-1.5 px-2.5 text-[11px]">
                                  Selected {settledDocs.length} {isVendor ? 'Purchase Invoice(s)' : 'Sales Invoice(s)'}
                                  <button
                                    type="button"
                                    onClick={() => applySettlementAllocations([])}
                                    className="ml-3 text-[11px] font-semibold text-rose-600 hover:text-rose-700 underline"
                                  >
                                    Clear All
                                  </button>
                                </td>
                                <td className="py-1.5 px-2.5 text-right font-mono font-black text-xs">
                                  {formatBDT(totalSettledSelected, { system: company.numberingSystem, symbol: company.currencySymbol })}
                                </td>
                                <td></td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })()}

              {/* Transaction Multi-Line Entries */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Double-Entry Transaction Lines
                  </span>
                  <button
                    type="button"
                    onClick={handleAddEntryRow}
                    className="text-xs font-bold text-emerald-600 hover:text-emerald-700"
                  >
                    + Add Line
                  </button>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-xs table-fixed border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px] tracking-wider">
                        <th className="py-2.5 px-3 w-[36%] text-left">Account Head (হিসাব খাত)</th>
                        <th className="py-2.5 px-3 w-[32%] text-left">Line Particulars / Note (বিবরণ)</th>
                        <th className="py-2.5 px-3 w-[15%] text-right">Debit ৳ (ডেবিট)</th>
                        <th className="py-2.5 px-3 w-[15%] text-right">Credit ৳ (ক্রেডিট)</th>
                        <th className="py-2.5 px-2 w-10 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {entries.map((en, idx) => (
                        <tr key={en.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-2 px-3">
                            <AccountHeadSearchSelect
                              accounts={selectableAccounts}
                              value={en.accountId}
                              onChange={(val) => handleEntryChange(idx, 'accountId', val)}
                              placeholder="-- Select Account Head --"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              placeholder="Line memo / check ref..."
                              value={en.description || ''}
                              onChange={(e) => handleEntryChange(idx, 'description', e.target.value)}
                              className="w-full text-xs border border-slate-300 rounded-md p-1.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="number"
                              step="0.01"
                              value={en.debit || ''}
                              onChange={(e) => handleEntryChange(idx, 'debit', parseFloat(e.target.value) || 0)}
                              className="w-full text-xs text-right font-mono font-bold border border-slate-300 rounded-md p-1.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                              placeholder="0.00"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="number"
                              step="0.01"
                              value={en.credit || ''}
                              onChange={(e) => handleEntryChange(idx, 'credit', parseFloat(e.target.value) || 0)}
                              className="w-full text-xs text-right font-mono font-bold border border-slate-300 rounded-md p-1.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                              placeholder="0.00"
                            />
                          </td>
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveEntryRow(idx)}
                              className="w-7 h-7 inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition"
                              title="Delete row"
                            >
                              ✕
                            </button>
                          </td>
                        </tr>
                      ))}

                      {/* Summary & Balance Checker Row */}
                      <tr className="bg-slate-50 font-black border-t-2 border-slate-300">
                        <td colSpan={2} className="py-2.5 px-3 text-right uppercase text-slate-700 text-[11px] tracking-wider">
                          Total (সর্বমোট টাকা):
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-black text-slate-950 text-sm bg-slate-100/70 border-l border-r border-slate-200">
                          ৳ {totalDebit.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-black text-slate-950 text-sm bg-slate-100/70 border-r border-slate-200">
                          ৳ {totalCredit.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 px-2 text-center bg-slate-100/70"></td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Balance Integrity Status Indicator */}
                <div className="flex items-center justify-between text-xs pt-1 px-1">
                  {isBalanced ? (
                    <span className="flex items-center text-emerald-700 font-bold">
                      <CheckCircle2 className="w-4 h-4 mr-1 text-emerald-600" />
                      Voucher is Balanced (Debit = Credit)
                    </span>
                  ) : (
                    <span className="flex items-center text-rose-600 font-bold">
                      <AlertCircle className="w-4 h-4 mr-1 text-rose-500" />
                      Difference: ৳ {Math.abs(totalDebit - totalCredit).toLocaleString(undefined, { minimumFractionDigits: 2 })} (Must be 0.00)
                    </span>
                  )}
                </div>
              </div>

              {/* Master Narration */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  General Narration / Particulars (বিবরণ) <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="Being amount paid / received against..."
                  value={narration}
                  onChange={(e) => setNarration(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs font-semibold">
                  {formError}
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!isBalanced}
                  className={`px-5 py-2 rounded-lg text-xs font-bold text-white transition ${
                    isBalanced
                      ? 'bg-emerald-600 hover:bg-emerald-500 shadow-md'
                      : 'bg-slate-300 cursor-not-allowed'
                  }`}
                >
                  Save Voucher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingVoucher && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-base font-bold text-rose-700 mb-2 flex items-center">
              <Trash2 className="w-5 h-5 mr-2" />
              Delete Voucher
            </h3>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Are you sure you want to permanently delete voucher{' '}
              <strong className="text-slate-900">{deletingVoucher.no}</strong>?
              This will update your double-entry General Ledger and Financial Statements.
            </p>
            <div className="flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setDeletingVoucher(null)}
                className="px-3.5 py-1.5 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveVouchers(vouchers.filter((v) => v.id !== deletingVoucher.id));
                  setDeletingVoucher(null);
                }}
                className="px-4 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-500 shadow-xs"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
