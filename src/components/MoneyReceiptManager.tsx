import React, { useState, useMemo } from 'react';
import { 
  ReceiptText, 
  Plus, 
  Search, 
  Filter, 
  Printer, 
  Pencil, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  Building2, 
  CreditCard, 
  Landmark, 
  Coins, 
  X, 
  FileCheck, 
  Check, 
  FileText,
  DollarSign,
  ArrowUpRight,
  ShieldCheck,
  Calendar
} from 'lucide-react';
import { 
  MoneyReceipt, 
  CompanyProfile, 
  FinancialYear, 
  Customer, 
  AccountHead, 
  BankBranch, 
  SalesInvoice, 
  Voucher,
  VoucherEntry,
  PaymentMode,
  ReceiptType
} from '../types';
import { formatBDT, formatDateBD, amountInWordsBDT, getLocalDateISO } from '../utils/formatters';

interface MoneyReceiptManagerProps {
  company: CompanyProfile;
  activeFY: FinancialYear | undefined;
  moneyReceipts: MoneyReceipt[];
  customers: Customer[];
  accounts: AccountHead[];
  bankBranches: BankBranch[];
  salesInvoices: SalesInvoice[];
  vouchers: Voucher[];
  onSaveMoneyReceipts: (updated: MoneyReceipt[]) => void;
  onSaveSalesInvoices: (updated: SalesInvoice[]) => void;
  onSaveVouchers: (updated: Voucher[]) => void;
  onViewPrintReceipt: (receipt: MoneyReceipt) => void;
  onViewVoucher?: (v: Voucher) => void;
  initialOpenModal?: boolean;
}

export const MoneyReceiptManager: React.FC<MoneyReceiptManagerProps> = ({
  company,
  activeFY,
  moneyReceipts,
  customers,
  accounts,
  bankBranches,
  salesInvoices,
  vouchers,
  onSaveMoneyReceipts,
  onSaveSalesInvoices,
  onSaveVouchers,
  onViewPrintReceipt,
  onViewVoucher,
  initialOpenModal = false,
}) => {
  // Modal states
  const [showAddModal, setShowAddModal] = useState(initialOpenModal);
  const [editingReceipt, setEditingReceipt] = useState<MoneyReceipt | null>(null);
  const [deletingReceipt, setDeletingReceipt] = useState<MoneyReceipt | null>(null);

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | PaymentMode>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'cancelled'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Form State
  const [formDate, setFormDate] = useState(() => getLocalDateISO());
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [manualCustomerName, setManualCustomerName] = useState<string>('');
  const [customerAddress, setCustomerAddress] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [customerBin, setCustomerBin] = useState<string>('');
  
  const [receiptType, setReceiptType] = useState<ReceiptType>('invoice_payment');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('cheque');
  const [depositedAccountId, setDepositedAccountId] = useState<string>('');
  
  // Cheque fields
  const [chequeNo, setChequeNo] = useState('');
  const [chequeDate, setChequeDate] = useState('');
  const [chequeType, setChequeType] = useState<'ac_payee' | 'bearer' | 'cash'>('ac_payee');
  const [payerBankName, setPayerBankName] = useState('');
  const [payerBranchName, setPayerBranchName] = useState('');
  
  // Electronic / MFS fields
  const [transactionId, setTransactionId] = useState('');
  const [mfsSenderNumber, setMfsSenderNumber] = useState('');
  
  // Amounts
  const [amount, setAmount] = useState<number | ''>('');
  const [discountAllowed, setDiscountAllowed] = useState<number | ''>('');
  const [taxDeducted, setTaxDeducted] = useState<number | ''>('');
  const [vatDeducted, setVatDeducted] = useState<number | ''>('');
  
  const [narration, setNarration] = useState('');
  const [preparedBy, setPreparedBy] = useState('Accounts Officer');
  const [autoCreateVoucher, setAutoCreateVoucher] = useState(true);
  const [formError, setFormError] = useState('');

  // Cash and bank accounts suitable for receiving money
  const cashAndBankAccounts = useMemo(() => {
    return accounts.filter((a) => a.isBankOrCash || a.category === 'current_asset' && (a.code.startsWith('111') || a.code.startsWith('112')));
  }, [accounts]);

  // Selected customer details
  const currentSelectedCustomer = useMemo(() => {
    return customers.find((c) => c.id === selectedCustomerId);
  }, [customers, selectedCustomerId]);

  // Outstanding recorded sales invoices for selected customer
  const customerOutstandingInvoices = useMemo(() => {
    if (!selectedCustomerId) return [];
    return salesInvoices.filter(
      (inv) =>
        inv.customerId === selectedCustomerId &&
        inv.isRecorded !== false &&
        ((inv.status !== 'paid' && inv.dueAmount > 0) ||
          (editingReceipt && editingReceipt.invoiceId === inv.id))
    );
  }, [salesInvoices, selectedCustomerId, editingReceipt]);

  // Auto-fill customer details when customer changes
  const handleCustomerSelect = (custId: string) => {
    setSelectedCustomerId(custId);
    setSelectedInvoiceId('');
    if (!custId) {
      setManualCustomerName('');
      setCustomerAddress('');
      setCustomerPhone('');
      setCustomerBin('');
      return;
    }
    const cust = customers.find((c) => c.id === custId);
    if (cust) {
      setManualCustomerName(cust.companyName || cust.name);
      setCustomerAddress(cust.address || '');
      setCustomerPhone(cust.phone || '');
      setCustomerBin(cust.binNumber || '');
    }
  };

  // Auto-fill amount & narration when selecting an invoice
  const handleInvoiceSelect = (invId: string) => {
    setSelectedInvoiceId(invId);
    if (!invId) return;
    const inv = salesInvoices.find((i) => i.id === invId);
    if (inv) {
      setAmount(inv.dueAmount);
      setNarration(`Received against Sales Invoice #${inv.invoiceNo} (Due: ${formatBDT(inv.dueAmount)})`);
    }
  };

  // Calculate net amount
  const grossAmountNum = typeof amount === 'number' ? amount : 0;
  const discountNum = typeof discountAllowed === 'number' ? discountAllowed : 0;
  const taxNum = typeof taxDeducted === 'number' ? taxDeducted : 0;
  const vatNum = typeof vatDeducted === 'number' ? vatDeducted : 0;
  const netAmountCalculated = Math.max(0, grossAmountNum - discountNum - taxNum - vatNum);

  // Generate next MR No
  const nextMRNo = useMemo(() => {
    const yearPrefix = activeFY?.startDate ? activeFY.startDate.substring(0, 4) : new Date().getFullYear().toString();
    const existingCounts = moneyReceipts.length + 1;
    return `MR-${yearPrefix}-${String(existingCounts).padStart(4, '0')}`;
  }, [moneyReceipts.length, activeFY]);

  // Initialize add modal
  const handleOpenAddModal = () => {
    setEditingReceipt(null);
    setFormDate(getLocalDateISO());
    setSelectedCustomerId('');
    setManualCustomerName('');
    setCustomerAddress('');
    setCustomerPhone('');
    setCustomerBin('');
    setSelectedInvoiceId('');
    setReceiptType('invoice_payment');
    setPaymentMode('cheque');
    setDepositedAccountId(cashAndBankAccounts[0]?.id || '');
    setChequeNo('');
    setChequeDate(getLocalDateISO());
    setChequeType('ac_payee');
    setPayerBankName('');
    setPayerBranchName('');
    setTransactionId('');
    setMfsSenderNumber('');
    setAmount('');
    setDiscountAllowed('');
    setTaxDeducted('');
    setVatDeducted('');
    setNarration('');
    setPreparedBy('Accounts Officer');
    setAutoCreateVoucher(true);
    setFormError('');
    setShowAddModal(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (receipt: MoneyReceipt) => {
    setEditingReceipt(receipt);
    setFormDate(receipt.date);
    setSelectedCustomerId(receipt.customerId || '');
    setManualCustomerName(receipt.customerName);
    setCustomerAddress(receipt.customerAddress || '');
    setCustomerPhone(receipt.customerPhone || '');
    setCustomerBin(receipt.customerBin || '');
    setReceiptType(receipt.receiptType);
    setSelectedInvoiceId(receipt.invoiceId || '');
    setPaymentMode(receipt.paymentMode);
    setDepositedAccountId(receipt.bankAccountId);
    setChequeNo(receipt.chequeNo || '');
    setChequeDate(receipt.chequeDate || '');
    setChequeType(receipt.chequeType || 'ac_payee');
    setPayerBankName(receipt.payerBankName || '');
    setPayerBranchName(receipt.payerBranchName || '');
    setTransactionId(receipt.transactionId || '');
    setMfsSenderNumber(receipt.mfsSenderNumber || '');
    setAmount(receipt.amount);
    setDiscountAllowed(receipt.discountAllowed || '');
    setTaxDeducted(receipt.taxDeducted || '');
    setVatDeducted(receipt.vatDeducted || '');
    setNarration(receipt.narration);
    setPreparedBy(receipt.preparedBy);
    setAutoCreateVoucher(false); // don't duplicate voucher on edit
    setFormError('');
    setShowAddModal(true);
  };

  // Handle Save
  const handleSaveReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCustomerName.trim()) {
      setFormError('Please select or specify customer / payer name.');
      return;
    }
    if (!amount || amount <= 0) {
      setFormError('Please enter a valid receipt amount greater than 0.');
      return;
    }
    if (!depositedAccountId) {
      setFormError('Please select deposited bank or cash account.');
      return;
    }

    const depAccount = accounts.find((a) => a.id === depositedAccountId);
    const depAccountName = depAccount?.name || 'Cash/Bank Account';
    const depBranch = bankBranches.find((b) => b.linkedAccountId === depositedAccountId);

    const linkedInv = salesInvoices.find((i) => i.id === selectedInvoiceId);

    if (editingReceipt) {
      const updatedList = moneyReceipts.map((mr) => {
        if (mr.id === editingReceipt.id) {
          return {
            ...mr,
            date: formDate,
            customerId: selectedCustomerId || undefined,
            customerName: manualCustomerName.trim(),
            customerAddress,
            customerPhone,
            customerBin,
            receiptType,
            invoiceId: selectedInvoiceId || undefined,
            invoiceNo: linkedInv ? linkedInv.invoiceNo : undefined,
            paymentMode,
            bankAccountId: depositedAccountId,
            bankAccountName: depAccountName,
            bankBranchId: depBranch?.id,
            chequeNo: paymentMode === 'cheque' ? chequeNo : undefined,
            chequeDate: paymentMode === 'cheque' ? chequeDate : undefined,
            chequeType: paymentMode === 'cheque' ? chequeType : undefined,
            payerBankName: (paymentMode === 'cheque' || paymentMode === 'beftn') ? payerBankName : undefined,
            payerBranchName: paymentMode === 'cheque' ? payerBranchName : undefined,
            transactionId: (paymentMode === 'beftn' || paymentMode === 'rtgs' || paymentMode === 'npsb' || paymentMode === 'bkash' || paymentMode === 'nagad' || paymentMode === 'rocket') ? transactionId : undefined,
            mfsSenderNumber: (paymentMode === 'bkash' || paymentMode === 'nagad' || paymentMode === 'rocket') ? mfsSenderNumber : undefined,
            amount: Number(amount),
            discountAllowed: discountNum > 0 ? discountNum : undefined,
            taxDeducted: taxNum > 0 ? taxNum : undefined,
            vatDeducted: vatNum > 0 ? vatNum : undefined,
            netAmount: netAmountCalculated,
            amountInWords: amountInWordsBDT(Number(amount)),
            narration: narration || `Received from ${manualCustomerName.trim()}`,
            preparedBy,
          };
        }
        return mr;
      });

      onSaveMoneyReceipts(updatedList);
      setShowAddModal(false);
      setEditingReceipt(null);
    } else {
      // Creating brand new Money Receipt
      const newMRId = `mr-${Date.now()}`;
      const newMRNo = nextMRNo;
      const createdVoucherNo = `RV-${newMRNo}`;

      // Save new Money Receipt record (App.tsx reconciles linked Sales Invoice status & auto-journals)
      const newMR: MoneyReceipt = {
        id: newMRId,
        mrNo: newMRNo,
        date: formDate,
        financialYearId: activeFY?.id || 'fy-current',
        customerId: selectedCustomerId || undefined,
        customerName: manualCustomerName.trim(),
        customerAddress,
        customerPhone,
        customerBin,
        receiptType,
        invoiceId: selectedInvoiceId || undefined,
        invoiceNo: linkedInv ? linkedInv.invoiceNo : undefined,
        paymentMode,
        bankAccountId: depositedAccountId,
        bankAccountName: depAccountName,
        bankBranchId: depBranch?.id,
        chequeNo: paymentMode === 'cheque' ? chequeNo : undefined,
        chequeDate: paymentMode === 'cheque' ? chequeDate : undefined,
        chequeType: paymentMode === 'cheque' ? chequeType : undefined,
        payerBankName: (paymentMode === 'cheque' || paymentMode === 'beftn') ? payerBankName : undefined,
        payerBranchName: paymentMode === 'cheque' ? payerBranchName : undefined,
        transactionId: (paymentMode === 'beftn' || paymentMode === 'rtgs' || paymentMode === 'npsb' || paymentMode === 'bkash' || paymentMode === 'nagad' || paymentMode === 'rocket') ? transactionId : undefined,
        mfsSenderNumber: (paymentMode === 'bkash' || paymentMode === 'nagad' || paymentMode === 'rocket') ? mfsSenderNumber : undefined,
        amount: Number(amount),
        discountAllowed: discountNum > 0 ? discountNum : undefined,
        taxDeducted: taxNum > 0 ? taxNum : undefined,
        vatDeducted: vatNum > 0 ? vatNum : undefined,
        netAmount: netAmountCalculated,
        amountInWords: amountInWordsBDT(Number(amount)),
        narration: narration || `Received from ${manualCustomerName.trim()}`,
        linkedVoucherNo: createdVoucherNo,
        preparedBy,
        status: 'active',
        createdAt: new Date().toISOString(),
      };

      onSaveMoneyReceipts([newMR, ...moneyReceipts]);
      setShowAddModal(false);
    }
  };

  // Confirm delete or cancel Money Receipt
  const handleConfirmDelete = () => {
    if (!deletingReceipt) return;
    const updated = moneyReceipts.filter((mr) => mr.id !== deletingReceipt.id);
    onSaveMoneyReceipts(updated);
    setDeletingReceipt(null);
  };

  // Filtered List
  const filteredReceipts = useMemo(() => {
    return moneyReceipts.filter((mr) => {
      // Search
      const search = searchTerm.toLowerCase();
      const matchSearch =
        !searchTerm ||
        mr.mrNo.toLowerCase().includes(search) ||
        mr.customerName.toLowerCase().includes(search) ||
        (mr.chequeNo && mr.chequeNo.toLowerCase().includes(search)) ||
        (mr.invoiceNo && mr.invoiceNo.toLowerCase().includes(search)) ||
        (mr.transactionId && mr.transactionId.toLowerCase().includes(search));

      // Payment Mode
      const matchMode = modeFilter === 'all' || mr.paymentMode === modeFilter;

      // Status
      const matchStatus = statusFilter === 'all' || mr.status === statusFilter;

      // Date range
      const matchStart = !startDate || mr.date >= startDate;
      const matchEnd = !endDate || mr.date <= endDate;

      return matchSearch && matchMode && matchStatus && matchStart && matchEnd;
    });
  }, [moneyReceipts, searchTerm, modeFilter, statusFilter, startDate, endDate]);

  // Aggregate Metrics
  const metrics = useMemo(() => {
    const totalCount = moneyReceipts.length;
    const totalCollected = moneyReceipts.filter((m) => m.status === 'active').reduce((sum, m) => sum + m.amount, 0);
    const cashCollected = moneyReceipts.filter((m) => m.status === 'active' && m.paymentMode === 'cash').reduce((sum, m) => sum + m.amount, 0);
    const bankCollected = moneyReceipts.filter((m) => m.status === 'active' && (m.paymentMode === 'bank' || m.paymentMode === 'cheque' || m.paymentMode === 'beftn' || m.paymentMode === 'rtgs' || m.paymentMode === 'npsb')).reduce((sum, m) => sum + m.amount, 0);
    const mfsCollected = moneyReceipts.filter((m) => m.status === 'active' && (m.paymentMode === 'bkash' || m.paymentMode === 'nagad' || m.paymentMode === 'rocket')).reduce((sum, m) => sum + m.amount, 0);

    return { totalCount, totalCollected, cashCollected, bankCollected, mfsCollected };
  }, [moneyReceipts]);

  return (
    <div className="space-y-6">
      {/* Header & Quick Action */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center">
            <ReceiptText className="w-5 h-5 text-emerald-600 mr-2" />
            Money Receipt Management (মানি রিসিট কালেকশন ও হিসাব)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Official commercial money receipts with Bangladesh Bank/Cheque clearing terms, invoice linkage, and double-entry ledger sync.
          </p>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition active:scale-95 shadow-xs shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Issue Money Receipt (মানি রিসিট গ্রহণ)</span>
        </button>
      </div>

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Total Collections</span>
            <ReceiptText className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-xl font-black text-slate-900 font-mono tracking-tight">
              {formatBDT(metrics.totalCollected)}
            </span>
            <span className="text-xs text-slate-500 font-bold">{metrics.totalCount} Receipts</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Cash Receipts (নগদ)</span>
            <Coins className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2">
            <span className="text-xl font-black text-slate-900 font-mono tracking-tight">
              {formatBDT(metrics.cashCollected)}
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Bank & Cheque Clearing</span>
            <Landmark className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2">
            <span className="text-xl font-black text-slate-900 font-mono tracking-tight">
              {formatBDT(metrics.bankCollected)}
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Mobile Banking (bKash/Nagad)</span>
            <CreditCard className="w-4 h-4 text-purple-600" />
          </div>
          <div className="mt-2">
            <span className="text-xl font-black text-slate-900 font-mono tracking-tight">
              {formatBDT(metrics.mfsCollected)}
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search box */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search by MR No, Customer, Cheque #, Invoice #..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full text-xs pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          {/* Mode Filter */}
          <div>
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as any)}
              className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none font-medium text-slate-700"
            >
              <option value="all">All Payment Modes</option>
              <option value="cheque">Bank Cheque</option>
              <option value="cash">Cash in Hand</option>
              <option value="beftn">BEFTN / Transfer</option>
              <option value="rtgs">RTGS</option>
              <option value="npsb">NPSB</option>
              <option value="bkash">bKash</option>
              <option value="nagad">Nagad</option>
              <option value="rocket">Rocket</option>
            </select>
          </div>

          {/* Date from */}
          <div>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none text-slate-700"
              title="From Date"
            />
          </div>

          {/* Date to */}
          <div>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none text-slate-700"
              title="To Date"
            />
          </div>
        </div>

        {(searchTerm || modeFilter !== 'all' || startDate || endDate) && (
          <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs text-slate-500">
            <span>Showing {filteredReceipts.length} matching receipts</span>
            <button
              onClick={() => {
                setSearchTerm('');
                setModeFilter('all');
                setStartDate('');
                setEndDate('');
              }}
              className="text-emerald-600 hover:text-emerald-700 font-semibold text-xs"
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {/* Money Receipt Register Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <th className="py-3 px-4">MR No & Date</th>
                <th className="py-3 px-4">Customer / Payer</th>
                <th className="py-3 px-4">Purpose / Invoice</th>
                <th className="py-3 px-4">Payment Method & Ref</th>
                <th className="py-3 px-4">Deposited Account</th>
                <th className="py-3 px-4 text-right">Amount (৳)</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredReceipts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <div className="max-w-xs mx-auto space-y-2">
                      <ReceiptText className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="font-semibold text-slate-600">No Money Receipts Found</p>
                      <p className="text-[11px] text-slate-400">
                        Issue your first customer collection receipt by clicking &ldquo;Issue Money Receipt&rdquo;.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredReceipts.map((mr) => (
                  <tr key={mr.id} className="hover:bg-slate-50/70 transition">
                    {/* MR No & Date */}
                    <td className="py-3.5 px-4">
                      <div className="font-mono font-black text-slate-900 text-xs">
                        {mr.mrNo}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                        {formatDateBD(mr.date)}
                      </div>
                    </td>

                    {/* Customer */}
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 text-xs">{mr.customerName}</div>
                      {mr.customerPhone && (
                        <div className="text-[11px] text-slate-500 mt-0.5">{mr.customerPhone}</div>
                      )}
                    </td>

                    {/* Purpose / Invoice */}
                    <td className="py-3.5 px-4">
                      {mr.invoiceNo ? (
                        <span className="inline-flex items-center px-2 py-0.5 bg-blue-50 text-blue-700 rounded font-semibold text-[10px] font-mono">
                          Bill: {mr.invoiceNo}
                        </span>
                      ) : (
                        <span className="text-slate-600 text-[11px]">
                          {mr.receiptType === 'advance' ? 'Advance' : mr.receiptType === 'security_deposit' ? 'Security Deposit' : 'General'}
                        </span>
                      )}
                    </td>

                    {/* Payment Mode */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center space-x-1.5 font-semibold text-slate-800 text-[11px]">
                        <span className="uppercase">{mr.paymentMode}</span>
                        {mr.chequeType === 'ac_payee' && (
                          <span className="text-[9px] bg-slate-100 text-slate-600 px-1 py-0.2 rounded font-normal">A/C Payee</span>
                        )}
                      </div>
                      {mr.chequeNo && (
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                          CHQ: {mr.chequeNo} ({mr.payerBankName || 'Bank'})
                        </div>
                      )}
                      {mr.transactionId && (
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5 truncate max-w-[140px]">
                          Txn: {mr.transactionId}
                        </div>
                      )}
                    </td>

                    {/* Deposited Account & Auto Journal */}
                    <td className="py-3.5 px-4 text-slate-700 text-[11px]">
                      <div className="font-medium truncate max-w-[180px]" title={mr.bankAccountName}>
                        {mr.bankAccountName}
                      </div>
                      {(() => {
                        const linkedVoucher = vouchers.find(
                          (v) => (v.sourceType === 'money_receipt' && v.sourceId === mr.id) ||
                                 v.referenceNo === mr.mrNo ||
                                 v.voucherNo === `RV-${mr.mrNo}` ||
                                 (mr.linkedVoucherNo && v.voucherNo === mr.linkedVoucherNo)
                        );
                        if (!linkedVoucher) {
                          return mr.linkedVoucherNo ? (
                            <span className="text-[10px] font-mono text-emerald-700 block mt-0.5">
                              RV: {mr.linkedVoucherNo}
                            </span>
                          ) : null;
                        }
                        return (
                          <button
                            type="button"
                            onClick={() => onViewVoucher?.(linkedVoucher)}
                            className="mt-1 inline-flex items-center space-x-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition cursor-pointer"
                            title="Click to view auto-generated double entry voucher"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                            <span>{linkedVoucher.voucherNo}</span>
                          </button>
                        );
                      })()}
                    </td>

                    {/* Amount */}
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 text-xs">
                      {formatBDT(mr.amount)}
                      {mr.netAmount !== mr.amount && (
                        <div className="text-[10px] text-slate-400 font-normal">
                          Net: {formatBDT(mr.netAmount)}
                        </div>
                      )}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          mr.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {mr.status}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={() => onViewPrintReceipt(mr)}
                          className="p-1.5 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 border border-slate-200 rounded transition"
                          title="Print / View Money Receipt"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleOpenEditModal(mr)}
                          className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 border border-slate-200 rounded transition"
                          title="Edit Receipt"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeletingReceipt(mr)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 rounded transition"
                          title="Delete / Cancel Receipt"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Issue / Edit Money Receipt Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full p-6 border border-slate-200 my-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center">
                  <ReceiptText className="w-5 h-5 text-emerald-600 mr-2" />
                  {editingReceipt ? 'Edit Money Receipt (মানি রিসিট সংশোধন)' : 'Issue Money Receipt (মানি রিসিট গ্রহণ)'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Record official payment collection and auto-post double-entry receipt voucher.
                </p>
              </div>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setEditingReceipt(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveReceipt} className="space-y-4 my-4">
              {/* Row 1: MR No & Posting Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Money Receipt No (স্বয়ংক্রিয় ক্রমিক নং)
                  </label>
                  <input
                    type="text"
                    disabled
                    value={editingReceipt ? editingReceipt.mrNo : nextMRNo}
                    className="w-full text-xs font-mono font-bold bg-slate-100 border border-slate-200 rounded-lg p-2.5 text-slate-700 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Receipt Date (প্রাপ্তির তারিখ) *
                  </label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 2: Customer Selection & Details */}
              <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 flex items-center">
                    <Building2 className="w-3.5 h-3.5 text-emerald-700 mr-1.5" />
                    Customer / Payer Information (গ্রাহক বিবরণ)
                  </span>
                  {currentSelectedCustomer && (
                    <span className="text-[11px] text-slate-500">
                      Credit Limit: <strong className="font-mono text-slate-900">{formatBDT(currentSelectedCustomer.creditLimit)}</strong>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Select Customer Account (তালিকা থেকে গ্রাহক)
                    </label>
                    <select
                      value={selectedCustomerId}
                      onChange={(e) => handleCustomerSelect(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none font-medium"
                    >
                      <option value="">-- Manual / Direct Payer --</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.companyName} ({c.name})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Payer Legal / Business Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Rahman Agro & Foods Ltd."
                      value={manualCustomerName}
                      onChange={(e) => {
                        const nextName = e.target.value;
                        setManualCustomerName(nextName);
                        if (selectedCustomerId) {
                          const linkedCust = customers.find((c) => c.id === selectedCustomerId);
                          const normalized = nextName.trim().toLowerCase();
                          const matchesLinked =
                            linkedCust &&
                            (linkedCust.name.trim().toLowerCase() === normalized ||
                              (linkedCust.companyName || '').trim().toLowerCase() === normalized);
                          if (!matchesLinked) {
                            setSelectedCustomerId('');
                            setSelectedInvoiceId('');
                          }
                        }
                      }}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none font-semibold text-slate-800"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Address</label>
                    <input
                      type="text"
                      placeholder="e.g. Tejgaon I/A, Dhaka"
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Phone</label>
                    <input
                      type="text"
                      placeholder="e.g. +880 1711-XXXXXX"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:outline-none font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">BIN (VAT) No</label>
                    <input
                      type="text"
                      placeholder="e.g. 001234567-0101"
                      value={customerBin}
                      onChange={(e) => setCustomerBin(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:outline-none font-mono"
                    />
                  </div>
                </div>

                {/* Outstanding Invoices Dropdown */}
                {selectedCustomerId && customerOutstandingInvoices.length > 0 && (
                  <div className="pt-2 border-t border-slate-200">
                    <label className="block text-[11px] font-bold text-emerald-800 mb-1">
                      Link Outstanding Sales Invoice (বকেয়া বিল পরিশোধ):
                    </label>
                    <select
                      value={selectedInvoiceId}
                      onChange={(e) => handleInvoiceSelect(e.target.value)}
                      className="w-full text-xs bg-emerald-50/70 border border-emerald-300 text-emerald-950 rounded-lg p-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none font-medium font-mono"
                    >
                      <option value="">-- No specific invoice (General / Advance receipt) --</option>
                      {customerOutstandingInvoices.map((inv) => (
                        <option key={inv.id} value={inv.id}>
                          {inv.invoiceNo} (Date: {formatDateBD(inv.date)} | Total: {formatBDT(inv.grandTotal)} | Due: {formatBDT(inv.dueAmount)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Row 3: Payment Method & Deposited Bank */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Method (পরিশোধের মাধ্যম) *
                  </label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value as any)}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none font-semibold text-slate-800"
                  >
                    <option value="cheque">Bank Cheque (ব্যাংক চেক)</option>
                    <option value="cash">Cash (নগদ টাকা)</option>
                    <option value="bank">Direct Bank Deposit (ব্যাংক জমা)</option>
                    <option value="beftn">BEFTN Electronic Transfer</option>
                    <option value="rtgs">RTGS Real-Time Transfer</option>
                    <option value="npsb">NPSB Instant Transfer</option>
                    <option value="bkash">bKash Mobile Banking</option>
                    <option value="nagad">Nagad Mobile Banking</option>
                    <option value="rocket">Rocket Mobile Banking</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Deposited To Account (জমা হিসাব / ব্যাংক) *
                  </label>
                  <select
                    required
                    value={depositedAccountId}
                    onChange={(e) => setDepositedAccountId(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none font-medium text-slate-800"
                  >
                    <option value="">-- Select Cash/Bank Head --</option>
                    {cashAndBankAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.code} - {acc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Conditional Cheque / Electronic Fields */}
              {paymentMode === 'cheque' && (
                <div className="p-3.5 bg-blue-50/50 rounded-xl border border-blue-200 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Cheque No *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. CHQ-789012"
                      value={chequeNo}
                      onChange={(e) => setChequeNo(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Cheque Date *</label>
                    <input
                      type="date"
                      required
                      value={chequeDate}
                      onChange={(e) => setChequeDate(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Drawn on Bank *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Eastern Bank PLC"
                      value={payerBankName}
                      onChange={(e) => setPayerBankName(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Cheque Type</label>
                    <select
                      value={chequeType}
                      onChange={(e) => setChequeType(e.target.value as any)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white font-medium"
                    >
                      <option value="ac_payee">A/C Payee</option>
                      <option value="bearer">Bearer</option>
                      <option value="cash">Cash Cheque</option>
                    </select>
                  </div>
                </div>
              )}

              {(paymentMode === 'beftn' || paymentMode === 'rtgs' || paymentMode === 'npsb') && (
                <div className="p-3.5 bg-blue-50/50 rounded-xl border border-blue-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Electronic Txn / Ref ID *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. BEFTN-2026-90214"
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Originating Bank Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Standard Chartered Bank"
                      value={payerBankName}
                      onChange={(e) => setPayerBankName(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white"
                    />
                  </div>
                </div>
              )}

              {(paymentMode === 'bkash' || paymentMode === 'nagad' || paymentMode === 'rocket') && (
                <div className="p-3.5 bg-purple-50/50 rounded-xl border border-purple-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Sender Mobile / Wallet No *</label>
                    <input
                      type="text"
                      required
                      placeholder="01XXXXXXXXX"
                      value={mfsSenderNumber}
                      onChange={(e) => setMfsSenderNumber(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">TrxID *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 9J182KLM90"
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white font-mono uppercase"
                    />
                  </div>
                </div>
              )}

              {/* Amounts & Deductions Breakdown */}
              <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200 space-y-3">
                <span className="text-xs font-bold text-slate-900 block">
                  Amount & Withholding Details (টাকার হিসাব ও উৎসে কর্তন)
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Gross Received Amount (টাকার পরিমাণ ৳) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0.01"
                      step="0.01"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      className="w-full text-sm font-mono font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none text-slate-950"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Less: AIT/TDS Deducted (উৎসে কর)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={taxDeducted}
                      onChange={(e) => setTaxDeducted(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      className="w-full text-xs font-mono border border-slate-300 rounded-lg p-2.5 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Less: VDS Deducted (উৎসে ভ্যাট)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={vatDeducted}
                      onChange={(e) => setVatDeducted(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      className="w-full text-xs font-mono border border-slate-300 rounded-lg p-2.5 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Net Deposited Amount + Words */}
                <div className="p-3 bg-emerald-50/70 rounded-lg border border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold text-emerald-900 block">
                      Net Amount to Deposit (ব্যাংক/ক্যাশ জমার নিট টাকা):
                    </span>
                    <span className="text-xs text-emerald-800 italic mt-0.5 block">
                      {grossAmountNum > 0 ? amountInWordsBDT(grossAmountNum) : 'Taka Zero Only'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-black font-mono text-emerald-950">
                      {formatBDT(netAmountCalculated)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Narration */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Narration / Remarks (বিবরণ ও বিবরণী নোট)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Received with thanks against invoice INV-2026-0001"
                  value={narration}
                  onChange={(e) => setNarration(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:outline-none"
                />
              </div>

              {/* Auto Create Voucher Checkbox (only on new) */}
              {!editingReceipt && (
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <label className="flex items-center space-x-2 text-xs font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoCreateVoucher}
                      onChange={(e) => setAutoCreateVoucher(e.target.checked)}
                      className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                    />
                    <span>
                      Auto-generate Double-Entry Receipt Voucher (RV) in Accounts Ledger (স্বয়ংক্রিয় জাবেদা ভাউচার তৈরি করুন)
                    </span>
                  </label>
                </div>
              )}

              {formError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 flex items-center space-x-2 text-xs text-rose-700">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setEditingReceipt(null);
                  }}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow-xs flex items-center space-x-1"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingReceipt ? 'Update Money Receipt' : 'Save & Issue Receipt'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingReceipt && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-base font-bold text-rose-700 mb-2 flex items-center">
              <Trash2 className="w-5 h-5 mr-2 text-rose-600" />
              Delete Money Receipt
            </h3>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Are you sure you want to delete Money Receipt <strong className="text-slate-900">{deletingReceipt.mrNo}</strong> for{' '}
              <strong className="text-slate-900">{formatBDT(deletingReceipt.amount)}</strong> from{' '}
              <strong className="text-slate-900">{deletingReceipt.customerName}</strong>?
              {deletingReceipt.invoiceNo && (
                <span className="block mt-2 text-amber-700 bg-amber-50 p-2 rounded border border-amber-200">
                  Note: The linked sales invoice ({deletingReceipt.invoiceNo}) will be updated and its paid balance reverted.
                </span>
              )}
            </p>
            <div className="flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setDeletingReceipt(null)}
                className="px-3.5 py-1.5 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-3.5 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-500 transition shadow-xs flex items-center space-x-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Confirm Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
