import React, { useState, useEffect, useMemo } from 'react';
import { 
  Receipt, 
  ShoppingCart, 
  Plus, 
  Search, 
  Eye, 
  Trash2, 
  Calendar, 
  Building, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  FileCheck,
  Zap,
  ArrowRight,
  BookOpen,
  RotateCcw,
  Globe,
  Pencil,
  Landmark
} from 'lucide-react';
import { 
  SalesInvoice, 
  PurchaseInvoice, 
  Customer, 
  Vendor, 
  InvoiceItem, 
  CompanyProfile,
  FinancialYear,
  BankBranch,
  Voucher,
  MoneyReceipt
} from '../types';
import { formatBDT, formatDateBD, getLocalDateISO } from '../utils/formatters';
import { calculateReceivableAging, calculatePayableAging } from '../utils/accountingEngine';

export const SUPPORTED_CURRENCIES = [
  { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka (BDT ৳)', defaultRate: 1 },
  { code: 'USD', symbol: '$', name: 'US Dollar (USD $)', defaultRate: 122.50 },
  { code: 'EUR', symbol: '€', name: 'Euro (EUR €)', defaultRate: 133.20 },
  { code: 'GBP', symbol: '£', name: 'British Pound (GBP £)', defaultRate: 155.80 },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan (CNY ¥)', defaultRate: 17.10 },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee (INR ₹)', defaultRate: 1.45 },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham (AED)', defaultRate: 33.35 },
  { code: 'SAR', symbol: 'SAR', name: 'Saudi Riyal (SAR)', defaultRate: 32.65 },
] as const;

interface InvoicingProps {
  company: CompanyProfile;
  activeFY: FinancialYear | undefined;
  salesInvoices: SalesInvoice[];
  purchaseInvoices: PurchaseInvoice[];
  bankBranches?: BankBranch[];
  customers: Customer[];
  vendors: Vendor[];
  vouchers?: Voucher[];
  moneyReceipts?: MoneyReceipt[];
  onViewVoucher?: (v: Voucher) => void;
  onSaveSalesInvoices: (invs: SalesInvoice[]) => void;
  onSavePurchaseInvoices: (bills: PurchaseInvoice[]) => void;
  onViewPrintSalesInvoice: (inv: SalesInvoice) => void;
  onViewPrintPurchaseInvoice: (bill: PurchaseInvoice) => void;
  initialType?: 'sales' | 'purchase';
  initialOpenModal?: boolean;
}

export const Invoicing: React.FC<InvoicingProps> = ({
  company,
  activeFY,
  salesInvoices,
  purchaseInvoices,
  bankBranches = [],
  customers,
  vendors,
  vouchers = [],
  moneyReceipts = [],
  onViewVoucher,
  onSaveSalesInvoices,
  onSavePurchaseInvoices,
  onViewPrintSalesInvoice,
  onViewPrintPurchaseInvoice,
  initialType = 'sales',
  initialOpenModal = false,
}) => {
  const [activeTab, setActiveTab] = useState<'sales' | 'purchase'>(initialType);
  useEffect(() => {
    setActiveTab(initialType);
  }, [initialType]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(initialOpenModal);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editingDocNo, setEditingDocNo] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [deletingDoc, setDeletingDoc] = useState<{ type: 'sales' | 'purchase'; id: string; no: string } | null>(null);

  const customerDueMap = useMemo(() => {
    const buckets = calculateReceivableAging(customers, salesInvoices, '9999-12-31', vouchers, moneyReceipts);
    return new Map(buckets.map((b) => [b.partyId, b]));
  }, [customers, salesInvoices, vouchers, moneyReceipts]);

  const vendorDueMap = useMemo(() => {
    const buckets = calculatePayableAging(vendors, purchaseInvoices, '9999-12-31', vouchers);
    return new Map(buckets.map((b) => [b.partyId, b]));
  }, [vendors, purchaseInvoices, vouchers]);

  // Recording State & Filter
  const [recordImmediately, setRecordImmediately] = useState(true);
  const [recordSuccessMessage, setRecordSuccessMessage] = useState<string | null>(null);
  const [recordingFilter, setRecordingFilter] = useState<'all' | 'recorded' | 'draft'>('all');

  const showRecordToast = (msg: string) => {
    setRecordSuccessMessage(msg);
    setTimeout(() => setRecordSuccessMessage(null), 4500);
  };

  const handleRecordSalesInvoice = (invId: string) => {
    const target = salesInvoices.find((i) => i.id === invId);
    const updated = salesInvoices.map((inv) => {
      if (inv.id === invId) {
        return {
          ...inv,
          isRecorded: true,
          recordedAt: new Date().toISOString(),
        };
      }
      return inv;
    });
    onSaveSalesInvoices(updated);
    showRecordToast(`Sales Invoice #${target?.invoiceNo || ''} recorded to Accounting! Double-entry vouchers (JV & RV) posted.`);
  };

  const handleUnrecordSalesInvoice = (invId: string) => {
    const target = salesInvoices.find((i) => i.id === invId);
    const updated = salesInvoices.map((inv) => {
      if (inv.id === invId) {
        return {
          ...inv,
          isRecorded: false,
          recordedAt: undefined,
        };
      }
      return inv;
    });
    onSaveSalesInvoices(updated);
    showRecordToast(`Sales Invoice #${target?.invoiceNo || ''} reverted to Draft (unrecorded from accounting).`);
  };

  const handleRecordPurchaseInvoice = (billId: string) => {
    const target = purchaseInvoices.find((b) => b.id === billId);
    const updated = purchaseInvoices.map((bill) => {
      if (bill.id === billId) {
        return {
          ...bill,
          isRecorded: true,
          recordedAt: new Date().toISOString(),
        };
      }
      return bill;
    });
    onSavePurchaseInvoices(updated);
    showRecordToast(`Purchase Bill #${target?.billNo || ''} recorded to Accounting! Double-entry vouchers (JV & PV) posted.`);
  };

  const handleUnrecordPurchaseInvoice = (billId: string) => {
    const target = purchaseInvoices.find((b) => b.id === billId);
    const updated = purchaseInvoices.map((bill) => {
      if (bill.id === billId) {
        return {
          ...bill,
          isRecorded: false,
          recordedAt: undefined,
        };
      }
      return bill;
    });
    onSavePurchaseInvoices(updated);
    showRecordToast(`Purchase Bill #${target?.billNo || ''} reverted to Draft (unrecorded from accounting).`);
  };

  // Form states
  const [date, setDate] = useState(() => getLocalDateISO());
  const [partyId, setPartyId] = useState('');
  const [challanNo, setChallanNo] = useState('');
  const [vendorInvoiceNo, setVendorInvoiceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<InvoiceItem[]>([
    {
      id: '1',
      description: '',
      qty: 1,
      unit: 'Pcs',
      unitPrice: 0,
      discount: 0,
      vatPercent: company.defaultVatPercent || 15,
      aitPercent: 0,
      amount: 0,
      vatAmount: 0,
    },
  ]);
  const [currency, setCurrency] = useState<'BDT' | 'USD' | 'EUR' | 'GBP' | 'CNY' | 'INR' | 'AED' | 'SAR'>('BDT');
  const [exchangeRate, setExchangeRate] = useState<number>(1);
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('Bank Payment');
  const [selectedBankId, setSelectedBankId] = useState('');
  const [chequeRef, setChequeRef] = useState('');
  const companyBankAccounts = company.bankAccounts || [];
  const defaultCompanyBank = companyBankAccounts.find((b) => b.isDefault) || companyBankAccounts[0];
  const [invoiceBankAccountId, setInvoiceBankAccountId] = useState<string>(() => defaultCompanyBank?.id || '');

  const bangladeshBanks = [
    'Dutch-Bangla Bank PLC',
    'BRAC Bank PLC',
    'Sonali Bank PLC',
    'City Bank PLC',
    'Eastern Bank PLC',
    'Islami Bank Bangladesh PLC',
    'Pubali Bank PLC',
    'Mutual Trust Bank PLC',
    'Southeast Bank PLC',
    'Standard Chartered Bangladesh',
    'Prime Bank PLC',
    'United Commercial Bank PLC',
  ];

  const generateDocNo = (isSales: boolean) => {
    const yearMatch = /^(\d{4})/.exec(date || '');
    const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
    if (isSales) {
      const count = salesInvoices.length + 1;
      return `INV-${year}-${String(count).padStart(3, '0')}`;
    } else {
      const count = purchaseInvoices.length + 1;
      return `BILL-${year}-${String(count).padStart(3, '0')}`;
    }
  };

  const parsePaymentMethodString = (raw?: string) => {
    if (!raw) return { method: 'Bank Payment', ref: '' };
    const m = /^(.*?)\s*\[Ref:\s*(.*?)\]\s*$/.exec(raw);
    if (m) return { method: m[1].trim() || 'Bank Payment', ref: m[2].trim() };
    return { method: raw, ref: '' };
  };

  const handleOpenAdd = (type: 'sales' | 'purchase') => {
    setActiveTab(type);
    setEditingDocId(null);
    setEditingDocNo(null);
    setFormError('');
    const todayLocal = getLocalDateISO();
    setDate(todayLocal);
    setPartyId('');
    setCurrency('BDT');
    setExchangeRate(1);
    setRecordImmediately(true);
    setChallanNo(`CH-${new Date().getFullYear()}/${Math.floor(100 + Math.random() * 900)}`);
    setVendorInvoiceNo('');
    setNotes('');
    setPaidAmount(0);
    setPaymentMethod('Bank Payment');
    setSelectedBankId(bankBranches[0]?.id || bangladeshBanks[0]);
    setChequeRef('');
    setInvoiceBankAccountId(type === 'sales' ? (defaultCompanyBank?.id || '') : '');
    setItems([
      {
        id: '1',
        description: '',
        qty: 1,
        unit: 'Pcs',
        unitPrice: 0,
        discount: 0,
        vatPercent: company.defaultVatPercent || 15,
        aitPercent: type === 'purchase' ? company.defaultAitPercent || 5 : 0,
        amount: 0,
        vatAmount: 0,
      },
    ]);
    setShowAddModal(true);
  };

  const handleOpenEditSales = (inv: SalesInvoice) => {
    if (inv.isRecorded !== false) return; // Recorded invoices cannot be edited
    setActiveTab('sales');
    setEditingDocId(inv.id);
    setEditingDocNo(inv.invoiceNo);
    setFormError('');
    setDate(inv.date);
    setPartyId(inv.customerId);
    const invCurr = (inv.currency as any) || 'BDT';
    const invRate = invCurr !== 'BDT' && (inv.exchangeRate || 1) > 0 ? (inv.exchangeRate || 1) : 1;
    setCurrency(invCurr);
    setExchangeRate(invRate);
    setChallanNo(inv.challanNo || '');
    setVendorInvoiceNo('');
    setNotes(inv.notes || '');
    const immBdtPaid = inv.initialPaidAmount !== undefined ? inv.initialPaidAmount : inv.paidAmount || 0;
    const modalPaid = invCurr !== 'BDT' ? Math.round((immBdtPaid / invRate) * 100) / 100 : immBdtPaid;
    setPaidAmount(modalPaid);
    const parsedPay = parsePaymentMethodString(inv.paymentMethod);
    setPaymentMethod(parsedPay.method);
    setSelectedBankId(bankBranches[0]?.id || bangladeshBanks[0]);
    setChequeRef(parsedPay.ref);
    setInvoiceBankAccountId(
      inv.selectedBankAccountId !== undefined
        ? inv.selectedBankAccountId
        : (defaultCompanyBank?.id || '')
    );
    setRecordImmediately(false);
    setItems(
      inv.items && inv.items.length > 0
        ? inv.items.map((it) => ({ ...it }))
        : [
            {
              id: '1',
              description: '',
              qty: 1,
              unit: 'Pcs',
              unitPrice: 0,
              discount: 0,
              vatPercent: company.defaultVatPercent || 15,
              aitPercent: 0,
              amount: 0,
              vatAmount: 0,
            },
          ]
    );
    setShowAddModal(true);
  };

  const handleOpenEditPurchase = (bill: PurchaseInvoice) => {
    if (bill.isRecorded !== false) return; // Recorded purchase bills cannot be edited
    setActiveTab('purchase');
    setEditingDocId(bill.id);
    setEditingDocNo(bill.billNo);
    setFormError('');
    setDate(bill.date);
    setPartyId(bill.vendorId);
    const billCurr = (bill.currency as any) || 'BDT';
    const billRate = billCurr !== 'BDT' && (bill.exchangeRate || 1) > 0 ? (bill.exchangeRate || 1) : 1;
    setCurrency(billCurr);
    setExchangeRate(billRate);
    setChallanNo(bill.challanNo || '');
    setVendorInvoiceNo(bill.vendorInvoiceNo || '');
    setNotes(bill.notes || '');
    const immBdtPaid = bill.initialPaidAmount !== undefined ? bill.initialPaidAmount : bill.paidAmount || 0;
    const modalPaid = billCurr !== 'BDT' ? Math.round((immBdtPaid / billRate) * 100) / 100 : immBdtPaid;
    setPaidAmount(modalPaid);
    const parsedPay = parsePaymentMethodString(bill.paymentMethod);
    setPaymentMethod(parsedPay.method);
    setSelectedBankId(bankBranches[0]?.id || bangladeshBanks[0]);
    setChequeRef(parsedPay.ref);
    setRecordImmediately(false);
    setItems(
      bill.items && bill.items.length > 0
        ? bill.items.map((it) => ({ ...it }))
        : [
            {
              id: '1',
              description: '',
              qty: 1,
              unit: 'Pcs',
              unitPrice: 0,
              discount: 0,
              vatPercent: company.defaultVatPercent || 15,
              aitPercent: company.defaultAitPercent || 5,
              amount: 0,
              vatAmount: 0,
            },
          ]
    );
    setShowAddModal(true);
  };

  const handleItemChange = (idx: number, field: keyof InvoiceItem, val: any) => {
    const updated = [...items];
    const item = { ...updated[idx], [field]: val };

    const qty = Number(item.qty) || 0;
    const price = Number(item.unitPrice) || 0;
    const discount = Number(item.discount) || 0;
    const vatPct = Number(item.vatPercent) || 0;

    const baseAmount = Math.max(0, qty * price - discount);
    const vatAmount = (baseAmount * vatPct) / 100;

    item.amount = baseAmount;
    item.vatAmount = vatAmount;

    updated[idx] = item;
    setItems(updated);
  };

  const handleAddItem = () => {
    setItems([
      ...items,
      {
        id: String(Date.now()),
        description: '',
        qty: 1,
        unit: 'Pcs',
        unitPrice: 0,
        discount: 0,
        vatPercent: company.defaultVatPercent || 15,
        aitPercent: activeTab === 'purchase' ? company.defaultAitPercent || 5 : 0,
        amount: 0,
        vatAmount: 0,
      },
    ]);
  };

  const handleRemoveItem = (idx: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== idx));
  };

  const currConfig = SUPPORTED_CURRENCIES.find((c) => c.code === currency) || SUPPORTED_CURRENCIES[0];
  const currSymbol = currConfig.symbol;
  const rate = currency === 'BDT' ? 1 : (Number(exchangeRate) > 0 ? Number(exchangeRate) : 1);

  // Amounts in invoice currency
  const enteredSubTotal = items.reduce((s, i) => s + (i.amount || 0), 0);
  const enteredVat = items.reduce((s, i) => s + (i.vatAmount || 0), 0);
  const enteredDiscount = items.reduce((s, i) => s + (Number(i.discount) || 0), 0);
  const enteredGrandTotal = enteredSubTotal + enteredVat;
  const enteredDueAmount = Math.max(0, enteredGrandTotal - paidAmount);

  // Statutory amounts converted to BDT for General Ledger double-entry & NBR tax
  const subTotal = Math.round(enteredSubTotal * rate * 100) / 100;
  const totalVat = Math.round(enteredVat * rate * 100) / 100;
  const totalDiscount = Math.round(enteredDiscount * rate * 100) / 100;
  const grandTotal = Math.round(enteredGrandTotal * rate * 100) / 100;
  const bdtPaidAmount = currency === 'BDT' ? paidAmount : Math.round(paidAmount * rate * 100) / 100;
  const dueAmount = Math.max(0, grandTotal - bdtPaidAmount);

  const getStatus = (): 'paid' | 'partial' | 'unpaid' => {
    if (paidAmount >= enteredGrandTotal && enteredGrandTotal > 0) return 'paid';
    if (paidAmount > 0) return 'partial';
    return 'unpaid';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyId) {
      setFormError(activeTab === 'sales' ? 'Please select a customer.' : 'Please select a vendor.');
      return;
    }
    if (items.some((i) => !i.description.trim() || i.unitPrice <= 0)) {
      setFormError('Please fill description and unit price for all items.');
      return;
    }

    setFormError('');

    let finalPaymentString = paymentMethod;
    if (paidAmount > 0) {
      if (chequeRef) {
        finalPaymentString = `${paymentMethod} [Ref: ${chequeRef}]`;
      } else {
        finalPaymentString = paymentMethod;
      }
    }

    if (activeTab === 'sales') {
      const cust = customers.find((c) => c.id === partyId);
      const existingSalesDoc = editingDocId ? salesInvoices.find((i) => i.id === editingDocId) : undefined;
      const chosenBank = invoiceBankAccountId
        ? companyBankAccounts.find((b) => b.id === invoiceBankAccountId) ||
          (existingSalesDoc?.selectedBankAccount?.id === invoiceBankAccountId
            ? existingSalesDoc.selectedBankAccount
            : undefined)
        : undefined;
      if (editingDocId) {
        const existing = existingSalesDoc;
        if (!existing || existing.isRecorded !== false) {
          setFormError('Recorded sales invoices cannot be edited.');
          return;
        }
        const updatedInv: SalesInvoice = {
          ...existing,
          challanNo,
          date,
          dueDate: date,
          customerId: partyId,
          customerName: cust?.name || 'Cash Customer',
          customerBin: cust?.binNumber,
          customerTin: cust?.tinNumber,
          customerAddress: cust?.address || '',
          currency,
          currencySymbol: currSymbol,
          exchangeRate: rate,
          foreignSubTotal: currency !== 'BDT' ? enteredSubTotal : undefined,
          foreignGrandTotal: currency !== 'BDT' ? enteredGrandTotal : undefined,
          items,
          subTotal,
          totalDiscount,
          totalVat,
          totalAit: 0,
          grandTotal,
          initialPaidAmount: bdtPaidAmount,
          paidAmount: bdtPaidAmount,
          dueAmount,
          status: getStatus(),
          paymentMethod: paidAmount > 0 ? finalPaymentString : undefined,
          selectedBankAccountId: invoiceBankAccountId,
          selectedBankAccount: chosenBank ? { ...chosenBank } : undefined,
          notes,
          financialYearId: activeFY?.id || existing.financialYearId || 'fy-current',
          isRecorded: recordImmediately,
          recordedAt: recordImmediately ? new Date().toISOString() : undefined,
        };
        onSaveSalesInvoices(salesInvoices.map((i) => (i.id === editingDocId ? updatedInv : i)));
        showRecordToast(
          recordImmediately
            ? `Sales Invoice #${updatedInv.invoiceNo} updated & recorded to accounting!`
            : `Draft Sales Invoice #${updatedInv.invoiceNo} updated.`
        );
      } else {
        const newInv: SalesInvoice = {
          id: `inv-${Date.now()}`,
          invoiceNo: generateDocNo(true),
          challanNo,
          date,
          dueDate: date,
          customerId: partyId,
          customerName: cust?.name || 'Cash Customer',
          customerBin: cust?.binNumber,
          customerTin: cust?.tinNumber,
          customerAddress: cust?.address || '',
          currency,
          currencySymbol: currSymbol,
          exchangeRate: rate,
          foreignSubTotal: currency !== 'BDT' ? enteredSubTotal : undefined,
          foreignGrandTotal: currency !== 'BDT' ? enteredGrandTotal : undefined,
          items,
          subTotal,
          totalDiscount,
          totalVat,
          totalAit: 0,
          grandTotal,
          initialPaidAmount: bdtPaidAmount,
          paidAmount: bdtPaidAmount,
          dueAmount,
          status: getStatus(),
          paymentMethod: paidAmount > 0 ? finalPaymentString : undefined,
          selectedBankAccountId: invoiceBankAccountId,
          selectedBankAccount: chosenBank ? { ...chosenBank } : undefined,
          notes,
          financialYearId: activeFY?.id || 'fy-current',
          isRecorded: recordImmediately,
          recordedAt: recordImmediately ? new Date().toISOString() : undefined,
        };
        onSaveSalesInvoices([newInv, ...salesInvoices]);
        showRecordToast(
          recordImmediately
            ? `Sales Invoice #${newInv.invoiceNo} saved & recorded to accounting!`
            : `Sales Invoice #${newInv.invoiceNo} saved as Draft (unrecorded). Click 'Record' anytime to post.`
        );
      }
    } else {
      const vend = vendors.find((v) => v.id === partyId);
      if (editingDocId) {
        const existing = purchaseInvoices.find((b) => b.id === editingDocId);
        if (!existing || existing.isRecorded !== false) {
          setFormError('Recorded purchase bills cannot be edited.');
          return;
        }
        const updatedBill: PurchaseInvoice = {
          ...existing,
          vendorInvoiceNo,
          challanNo,
          date,
          dueDate: date,
          vendorId: partyId,
          vendorName: vend?.name || 'Supplier',
          vendorBin: vend?.binNumber,
          vendorTin: vend?.tinNumber,
          vendorAddress: vend?.address || '',
          currency,
          currencySymbol: currSymbol,
          exchangeRate: rate,
          foreignSubTotal: currency !== 'BDT' ? enteredSubTotal : undefined,
          foreignGrandTotal: currency !== 'BDT' ? enteredGrandTotal : undefined,
          items,
          subTotal,
          totalDiscount,
          totalVat,
          totalAit: 0,
          grandTotal,
          initialPaidAmount: bdtPaidAmount,
          paidAmount: bdtPaidAmount,
          dueAmount,
          status: getStatus(),
          paymentMethod: paidAmount > 0 ? finalPaymentString : undefined,
          notes,
          financialYearId: activeFY?.id || existing.financialYearId || 'fy-current',
          isRecorded: recordImmediately,
          recordedAt: recordImmediately ? new Date().toISOString() : undefined,
        };
        onSavePurchaseInvoices(purchaseInvoices.map((b) => (b.id === editingDocId ? updatedBill : b)));
        showRecordToast(
          recordImmediately
            ? `Purchase Bill #${updatedBill.billNo} updated & recorded to accounting!`
            : `Draft Purchase Bill #${updatedBill.billNo} updated.`
        );
      } else {
        const newBill: PurchaseInvoice = {
          id: `bill-${Date.now()}`,
          billNo: generateDocNo(false),
          vendorInvoiceNo,
          challanNo,
          date,
          dueDate: date,
          vendorId: partyId,
          vendorName: vend?.name || 'Supplier',
          vendorBin: vend?.binNumber,
          vendorTin: vend?.tinNumber,
          vendorAddress: vend?.address || '',
          currency,
          currencySymbol: currSymbol,
          exchangeRate: rate,
          foreignSubTotal: currency !== 'BDT' ? enteredSubTotal : undefined,
          foreignGrandTotal: currency !== 'BDT' ? enteredGrandTotal : undefined,
          items,
          subTotal,
          totalDiscount,
          totalVat,
          totalAit: 0,
          grandTotal,
          initialPaidAmount: bdtPaidAmount,
          paidAmount: bdtPaidAmount,
          dueAmount,
          status: getStatus(),
          paymentMethod: paidAmount > 0 ? finalPaymentString : undefined,
          notes,
          financialYearId: activeFY?.id || 'fy-current',
          isRecorded: recordImmediately,
          recordedAt: recordImmediately ? new Date().toISOString() : undefined,
        };
        onSavePurchaseInvoices([newBill, ...purchaseInvoices]);
        showRecordToast(
          recordImmediately
            ? `Purchase Bill #${newBill.billNo} saved & recorded to accounting!`
            : `Purchase Bill #${newBill.billNo} saved as Draft (unrecorded). Click 'Record' anytime to post.`
        );
      }
    }

    setEditingDocId(null);
    setEditingDocNo(null);
    setShowAddModal(false);
  };

  const handleConfirmDelete = () => {
    if (!deletingDoc) return;
    if (deletingDoc.type === 'sales') {
      onSaveSalesInvoices(salesInvoices.filter((i) => i.id !== deletingDoc.id));
    } else {
      onSavePurchaseInvoices(purchaseInvoices.filter((b) => b.id !== deletingDoc.id));
    }
    setDeletingDoc(null);
  };

  const findVoucherForDoc = (docNo: string, type: 'journal' | 'receipt' | 'payment') => {
    return vouchers.find(
      (v) => (v.referenceNo === docNo || v.sourceDocNo === docNo || v.voucherNo.includes(docNo)) && v.type === type
    );
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'partial':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      default:
        return 'bg-rose-100 text-rose-800 border-rose-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center">
            {activeTab === 'sales' ? (
              <Receipt className="w-5 h-5 text-emerald-600 mr-2" />
            ) : (
              <ShoppingCart className="w-5 h-5 text-blue-600 mr-2" />
            )}
            Commercial Invoicing &amp; Billing (চালান ও বিল)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            NBR Mushak 6.3 Tax Invoicing with Multi-Currency support, VAT breakdown, and Purchase Bills with TDS/AIT tracking.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => handleOpenAdd('sales')}
            className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>+ Sales Invoice (Mushak 6.3)</span>
          </button>
          <button
            onClick={() => handleOpenAdd('purchase')}
            className="inline-flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>+ Purchase Bill</span>
          </button>
        </div>
      </div>

      {/* Toast Alert Banner */}
      {recordSuccessMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-xl flex items-center justify-between text-xs font-semibold shadow-xs">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{recordSuccessMessage}</span>
          </div>
          <button
            onClick={() => setRecordSuccessMessage(null)}
            className="text-emerald-700 hover:text-emerald-900 text-xs font-bold px-2 py-0.5 rounded hover:bg-emerald-100 cursor-pointer"
          >
            ✕ Dismiss
          </button>
        </div>
      )}

      {/* Tabs, Recording Filter & Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => { setActiveTab('sales'); setRecordingFilter('all'); }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                activeTab === 'sales'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Receipt className="w-4 h-4" />
              <span>Sales Invoices (মূসক-৬.৩) ({salesInvoices.length})</span>
            </button>
            <button
              onClick={() => { setActiveTab('purchase'); setRecordingFilter('all'); }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                activeTab === 'purchase'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Purchase Bills ({purchaseInvoices.length})</span>
            </button>
          </div>

          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by Invoice #, Party, BIN..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Status Filter Sub-Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center space-x-2">
            <span className="text-[11px] font-semibold text-slate-500">Filter Accounting Status:</span>
            <button
              onClick={() => setRecordingFilter('all')}
              className={`px-2.5 py-1 rounded text-xs font-bold transition ${
                recordingFilter === 'all'
                  ? 'bg-slate-800 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer'
              }`}
            >
              All ({activeTab === 'sales' ? salesInvoices.length : purchaseInvoices.length})
            </button>
            <button
              onClick={() => setRecordingFilter('recorded')}
              className={`px-2.5 py-1 rounded text-xs font-bold transition flex items-center space-x-1 ${
                recordingFilter === 'recorded'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 cursor-pointer'
              }`}
            >
              <CheckCircle2 className="w-3 h-3" />
              <span>
                Recorded to Accounts ({
                  activeTab === 'sales'
                    ? salesInvoices.filter((i) => i.isRecorded !== false).length
                    : purchaseInvoices.filter((b) => b.isRecorded !== false).length
                })
              </span>
            </button>
            <button
              onClick={() => setRecordingFilter('draft')}
              className={`px-2.5 py-1 rounded text-xs font-bold transition flex items-center space-x-1 ${
                recordingFilter === 'draft'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 cursor-pointer'
              }`}
            >
              <Clock className="w-3 h-3" />
              <span>
                Draft / Unrecorded ({
                  activeTab === 'sales'
                    ? salesInvoices.filter((i) => i.isRecorded === false).length
                    : purchaseInvoices.filter((b) => b.isRecorded === false).length
                })
              </span>
            </button>
          </div>
          <div className="text-[11px] text-slate-500 italic">
            * Invoices only hit General Ledger &amp; Subledgers after being <strong>Recorded</strong>.
          </div>
        </div>
      </div>

      {/* Invoices List */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          {activeTab === 'sales' ? (
            <table className="w-full text-left text-xs border-collapse min-w-[1280px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4 whitespace-nowrap w-36 text-left">Invoice #</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-28 text-left">Date</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-32 text-left">Challan #</th>
                  <th className="py-3.5 px-4 whitespace-nowrap min-w-[200px] text-left">Customer Name &amp; BIN</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-36 text-right">Subtotal</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-32 text-right">VAT (মূসক)</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-44 text-right">Grand Total</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-32 text-center">Payment Status</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-52 text-center">Accounting Status &amp; Journals</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-36 text-center pr-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {salesInvoices
                  .filter((i) => {
                    const matchesSearch =
                      i.invoiceNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      i.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      (i.customerBin && i.customerBin.includes(searchTerm));
                    if (!matchesSearch) return false;
                    if (recordingFilter === 'recorded') return i.isRecorded !== false;
                    if (recordingFilter === 'draft') return i.isRecorded === false;
                    return true;
                  }).length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400">
                      <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="font-semibold text-slate-600">No Sales Invoices Found</p>
                      <p className="text-xs text-slate-400 mt-1">
                        {recordingFilter !== 'all'
                          ? 'Try selecting a different accounting status filter above.'
                          : 'Click "+ Sales Invoice (Mushak 6.3)" above to create your first invoice.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  salesInvoices
                    .filter((i) => {
                      const matchesSearch =
                        i.invoiceNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        i.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (i.customerBin && i.customerBin.includes(searchTerm));
                      if (!matchesSearch) return false;
                      if (recordingFilter === 'recorded') return i.isRecorded !== false;
                      if (recordingFilter === 'draft') return i.isRecorded === false;
                      return true;
                    })
                    .map((inv) => {
                      const isRecorded = inv.isRecorded !== false;
                      const salesVoucher = isRecorded ? findVoucherForDoc(inv.invoiceNo, 'journal') : undefined;
                      const receiptVoucher = isRecorded ? findVoucherForDoc(inv.invoiceNo, 'receipt') : undefined;

                      return (
                        <tr key={inv.id} className={`transition ${isRecorded ? 'hover:bg-slate-50/70' : 'bg-amber-50/25 hover:bg-amber-50/45'}`}>
                          <td className="py-3.5 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">
                            {inv.invoiceNo}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-slate-600 whitespace-nowrap">
                            {formatDateBD(inv.date)}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                            {inv.challanNo || '-'}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-bold text-slate-900 leading-snug">{inv.customerName}</div>
                            {inv.customerBin && (
                              <div className="text-[11px] font-mono text-slate-500 mt-0.5">BIN: {inv.customerBin}</div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono whitespace-nowrap">
                            {inv.currency && inv.currency !== 'BDT' && inv.foreignSubTotal ? (
                              <div className="flex flex-col items-end">
                                <span className="font-bold text-slate-900">
                                  {inv.currencySymbol || ''} {inv.foreignSubTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                                <span className="text-[10px] text-slate-500 font-medium mt-0.5">
                                  ≈ {formatBDT(inv.subTotal, { system: company.numberingSystem, symbol: company.currencySymbol })}
                                </span>
                              </div>
                            ) : (
                              <span className="font-semibold text-slate-800">
                                {formatBDT(inv.subTotal, { system: company.numberingSystem, symbol: company.currencySymbol })}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-emerald-700 whitespace-nowrap">
                            {formatBDT(inv.totalVat, { system: company.numberingSystem, symbol: company.currencySymbol })}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono whitespace-nowrap">
                            {inv.currency && inv.currency !== 'BDT' ? (
                              <div className="flex flex-col items-end">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <span className="text-[10px] px-1.5 py-0.5 bg-emerald-100 text-emerald-800 rounded font-black border border-emerald-300">
                                    {inv.currency}
                                  </span>
                                  <span className="text-emerald-700 font-black text-sm">
                                    {inv.currencySymbol || ''}{' '}
                                    {(inv.foreignGrandTotal || (inv.exchangeRate ? inv.grandTotal / inv.exchangeRate : inv.grandTotal)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-500 font-medium mt-0.5">
                                  ≈ {formatBDT(inv.grandTotal, { system: company.numberingSystem, symbol: company.currencySymbol })}
                                </div>
                              </div>
                            ) : (
                              <span className="font-black text-slate-900 text-sm">
                                {formatBDT(inv.grandTotal, { system: company.numberingSystem, symbol: company.currencySymbol })}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <div className="flex flex-col items-center gap-0.5">
                              <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase border ${getStatusBadge(inv.status)}`}>
                                {inv.status}
                              </span>
                              {inv.paidAmount > 0 && (
                                <span className="text-[10px] font-mono text-slate-500">
                                  {inv.dueAmount > 0
                                    ? `Rcvd: ${formatBDT(inv.paidAmount, { showSymbol: true, system: company.numberingSystem, symbol: company.currencySymbol, decimals: 0 })} · Due: ${formatBDT(inv.dueAmount, { showSymbol: true, system: company.numberingSystem, symbol: company.currencySymbol, decimals: 0 })}`
                                    : `Paid: ${formatBDT(inv.paidAmount, { showSymbol: true, system: company.numberingSystem, symbol: company.currencySymbol, decimals: 0 })}`}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            {isRecorded ? (
                              <div className="flex flex-col items-center gap-1">
                                <span className="inline-flex items-center text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600 mr-1 shrink-0" />
                                  Recorded (হিসাবভুক্ত)
                                </span>
                                <div className="flex items-center gap-1.5 justify-center">
                                  {salesVoucher && (
                                    <button
                                      type="button"
                                      onClick={() => onViewVoucher && onViewVoucher(salesVoucher)}
                                      className="inline-flex items-center text-[10px] font-mono font-bold px-2 py-0.5 rounded border bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100 transition cursor-pointer"
                                      title="Click to view auto-generated Sales Journal"
                                    >
                                      <span>JV-{inv.invoiceNo}</span>
                                    </button>
                                  )}
                                  {inv.paidAmount > 0 && receiptVoucher && (
                                    <button
                                      type="button"
                                      onClick={() => onViewVoucher && onViewVoucher(receiptVoucher)}
                                      className="inline-flex items-center text-[9px] font-mono font-semibold px-2 py-0.5 rounded border bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 transition cursor-pointer"
                                      title="Click to view payment Receipt Voucher"
                                    >
                                      <span>RV-{inv.invoiceNo}</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center gap-1.5">
                                <span className="inline-flex items-center text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-300 px-2.5 py-0.5 rounded-full">
                                  <Clock className="w-3 h-3 text-amber-600 mr-1 shrink-0" />
                                  Draft (খসড়া)
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRecordSalesInvoice(inv.id)}
                                  className="inline-flex items-center space-x-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[11px] font-bold shadow-xs transition cursor-pointer"
                                  title="Click to record this invoice: Hits General Ledger & Customer Sub-ledger"
                                >
                                  <BookOpen className="w-3 h-3 mr-1" />
                                  <span>Record to Accounts</span>
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap pr-6">
                            <div className="flex items-center justify-center space-x-1">
                              {!isRecorded ? (
                                <>
                                  <button
                                    onClick={() => handleOpenEditSales(inv)}
                                    className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition cursor-pointer"
                                    title="Edit Unrecorded Draft Invoice"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleRecordSalesInvoice(inv.id)}
                                    className="p-1.5 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 rounded transition cursor-pointer"
                                    title="Record Invoice to Accounting"
                                  >
                                    <BookOpen className="w-4 h-4" />
                                  </button>
                                </>
                              ) : (
                                <button
                                  onClick={() => handleUnrecordSalesInvoice(inv.id)}
                                  className="p-1.5 text-amber-600 hover:text-amber-800 hover:bg-amber-50 rounded transition cursor-pointer"
                                  title="Revert to Draft (Unrecord from Accounting)"
                                >
                                  <RotateCcw className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                onClick={() => onViewPrintSalesInvoice(inv)}
                                className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-slate-100 rounded transition cursor-pointer"
                                title="Print Mushak 6.3 Tax Invoice"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setDeletingDoc({ type: 'sales', id: inv.id, no: inv.invoiceNo })}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded transition cursor-pointer"
                                title="Delete Invoice"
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
          ) : (
            <table className="w-full text-left text-xs border-collapse min-w-[1280px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4 whitespace-nowrap w-36 text-left">Bill #</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-28 text-left">Date</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-32 text-left">Vendor Inv #</th>
                  <th className="py-3.5 px-4 whitespace-nowrap min-w-[200px] text-left">Vendor Name</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-36 text-right">Subtotal</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-32 text-right">VAT</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-44 text-right">Grand Total</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-32 text-center">Payment Status</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-52 text-center">Accounting Status &amp; Journals</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-36 text-center pr-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchaseInvoices
                  .filter((b) => {
                    const matchesSearch =
                      b.billNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      b.vendorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      (b.vendorInvoiceNo && b.vendorInvoiceNo.includes(searchTerm));
                    if (!matchesSearch) return false;
                    if (recordingFilter === 'recorded') return b.isRecorded !== false;
                    if (recordingFilter === 'draft') return b.isRecorded === false;
                    return true;
                  }).length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400">
                      <ShoppingCart className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="font-semibold text-slate-600">No Purchase Bills Found</p>
                      <p className="text-xs text-slate-400 mt-1">
                        {recordingFilter !== 'all'
                          ? 'Try selecting a different accounting status filter above.'
                          : 'Click "+ Purchase Bill" above to enter your first vendor bill.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  purchaseInvoices
                    .filter((b) => {
                      const matchesSearch =
                        b.billNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        b.vendorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (b.vendorInvoiceNo && b.vendorInvoiceNo.includes(searchTerm));
                      if (!matchesSearch) return false;
                      if (recordingFilter === 'recorded') return b.isRecorded !== false;
                      if (recordingFilter === 'draft') return b.isRecorded === false;
                      return true;
                    })
                    .map((bill) => {
                      const isRecorded = bill.isRecorded !== false;
                      const purchaseVoucher = isRecorded ? findVoucherForDoc(bill.billNo, 'journal') : undefined;
                      const paymentVoucher = isRecorded ? findVoucherForDoc(bill.billNo, 'payment') : undefined;

                      return (
                        <tr key={bill.id} className={`transition ${isRecorded ? 'hover:bg-slate-50/70' : 'bg-amber-50/25 hover:bg-amber-50/45'}`}>
                          <td className="py-3.5 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">
                            {bill.billNo}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-slate-600 whitespace-nowrap">
                            {formatDateBD(bill.date)}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                            {bill.vendorInvoiceNo || '-'}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-slate-900 whitespace-nowrap">
                            {bill.vendorName}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono whitespace-nowrap">
                            {bill.currency && bill.currency !== 'BDT' && bill.foreignSubTotal ? (
                              <div className="flex flex-col items-end">
                                <span className="font-bold text-slate-900">
                                  {bill.currencySymbol || ''} {bill.foreignSubTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                                <span className="text-[10px] text-slate-500 font-medium mt-0.5">
                                  ≈ {formatBDT(bill.subTotal, { system: company.numberingSystem, symbol: company.currencySymbol })}
                                </span>
                              </div>
                            ) : (
                              <span className="font-semibold text-slate-800">
                                {formatBDT(bill.subTotal, { system: company.numberingSystem, symbol: company.currencySymbol })}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-emerald-700 whitespace-nowrap">
                            {formatBDT(bill.totalVat, { system: company.numberingSystem, symbol: company.currencySymbol })}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono whitespace-nowrap">
                            {bill.currency && bill.currency !== 'BDT' ? (
                              <div className="flex flex-col items-end">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <span className="text-[10px] px-1.5 py-0.5 bg-blue-100 text-blue-800 rounded font-black border border-blue-200">
                                    {bill.currency}
                                  </span>
                                  <span className="text-blue-700 font-black text-sm">
                                    {bill.currencySymbol || ''}{' '}
                                    {(bill.foreignGrandTotal || (bill.exchangeRate ? bill.grandTotal / bill.exchangeRate : bill.grandTotal)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-500 font-medium mt-0.5">
                                  ≈ {formatBDT(bill.grandTotal, { system: company.numberingSystem, symbol: company.currencySymbol })}
                                </div>
                              </div>
                            ) : (
                              <span className="font-black text-slate-900 text-sm">
                                {formatBDT(bill.grandTotal, { system: company.numberingSystem, symbol: company.currencySymbol })}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <div className="flex flex-col items-center gap-0.5">
                              <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase border ${getStatusBadge(bill.status)}`}>
                                {bill.status}
                              </span>
                              {bill.paidAmount > 0 && (
                                <span className="text-[10px] font-mono text-slate-500">
                                  {bill.dueAmount > 0
                                    ? `Paid: ${formatBDT(bill.paidAmount, { showSymbol: true, system: company.numberingSystem, symbol: company.currencySymbol, decimals: 0 })} · Due: ${formatBDT(bill.dueAmount, { showSymbol: true, system: company.numberingSystem, symbol: company.currencySymbol, decimals: 0 })}`
                                    : `Paid: ${formatBDT(bill.paidAmount, { showSymbol: true, system: company.numberingSystem, symbol: company.currencySymbol, decimals: 0 })}`}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            {isRecorded ? (
                              <div className="flex flex-col items-center gap-1">
                                <span className="inline-flex items-center text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600 mr-1 shrink-0" />
                                  Recorded (হিসাবভুক্ত)
                                </span>
                                <div className="flex items-center gap-1.5 justify-center">
                                  {purchaseVoucher && (
                                    <button
                                      type="button"
                                      onClick={() => onViewVoucher && onViewVoucher(purchaseVoucher)}
                                      className="inline-flex items-center text-[10px] font-mono font-bold px-2 py-0.5 rounded border bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100 transition cursor-pointer"
                                      title="Click to view auto-generated Purchase Journal"
                                    >
                                      <span>JV-{bill.billNo}</span>
                                    </button>
                                  )}
                                  {bill.paidAmount > 0 && paymentVoucher && (
                                    <button
                                      type="button"
                                      onClick={() => onViewVoucher && onViewVoucher(paymentVoucher)}
                                      className="inline-flex items-center text-[9px] font-mono font-semibold px-2 py-0.5 rounded border bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100 transition cursor-pointer"
                                      title="Click to view Payment Voucher"
                                    >
                                      <span>PV-{bill.billNo}</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center gap-1.5">
                                <span className="inline-flex items-center text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-300 px-2.5 py-0.5 rounded-full">
                                  <Clock className="w-3 h-3 text-amber-600 mr-1 shrink-0" />
                                  Draft (খসড়া)
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRecordPurchaseInvoice(bill.id)}
                                  className="inline-flex items-center space-x-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[11px] font-bold shadow-xs transition cursor-pointer"
                                  title="Click to record this bill: Hits General Ledger & Vendor Sub-ledger"
                                >
                                  <BookOpen className="w-3 h-3 mr-1" />
                                  <span>Record to Accounts</span>
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap pr-6">
                            <div className="flex items-center justify-center space-x-1">
                              {!isRecorded ? (
                                <>
                                  <button
                                    onClick={() => handleOpenEditPurchase(bill)}
                                    className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition cursor-pointer"
                                    title="Edit Unrecorded Draft Bill"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleRecordPurchaseInvoice(bill.id)}
                                    className="p-1.5 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 rounded transition cursor-pointer"
                                    title="Record Bill to Accounting"
                                  >
                                    <BookOpen className="w-4 h-4" />
                                  </button>
                                </>
                              ) : (
                                <button
                                  onClick={() => handleUnrecordPurchaseInvoice(bill.id)}
                                  className="p-1.5 text-amber-600 hover:text-amber-800 hover:bg-amber-50 rounded transition cursor-pointer"
                                  title="Revert to Draft (Unrecord from Accounting)"
                                >
                                  <RotateCcw className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                onClick={() => onViewPrintPurchaseInvoice(bill)}
                                className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-slate-100 rounded transition cursor-pointer"
                                title="View Purchase Bill"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setDeletingDoc({ type: 'purchase', id: bill.id, no: bill.billNo })}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded transition cursor-pointer"
                                title="Delete Bill"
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
          )}
        </div>
      </div>

      {/* Add Invoice Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full p-6 border border-slate-200 my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center">
                {activeTab === 'sales' ? (
                  <>
                    <Receipt className="w-5 h-5 text-emerald-600 mr-2" />
                    {editingDocId ? 'Edit Draft Sales Invoice (Mushak 6.3)' : 'New Sales Invoice (Mushak 6.3 Tax Invoice)'}
                  </>
                ) : (
                  <>
                    <ShoppingCart className="w-5 h-5 text-blue-600 mr-2" />
                    {editingDocId ? 'Edit Draft Vendor Purchase Bill' : 'New Vendor Purchase Bill'}
                  </>
                )}
              </h3>
              <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded">
                Doc #: {editingDocNo || generateDocNo(activeTab === 'sales')}
              </span>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {activeTab === 'sales' ? 'Customer (ক্রেতা)' : 'Vendor (সরবরাহকারী)'} <span className="text-rose-500">*</span>
                  </label>
                  {activeTab === 'sales' ? (
                    <select
                      required
                      value={partyId}
                      onChange={(e) => setPartyId(e.target.value)}
                      className="w-full h-10 text-xs border border-slate-300 rounded-lg px-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                    >
                      <option value="">-- Choose Customer --</option>
                      {customers.map((c) => {
                        const custDue = customerDueMap.get(c.id)?.totalDue ?? (c.openingBalance || 0);
                        return (
                          <option key={c.id} value={c.id}>
                            {c.code} - {c.name} {c.binNumber ? `(BIN: ${c.binNumber})` : ''} — Due: {formatBDT(custDue, { system: company.numberingSystem, symbol: company.currencySymbol, parenthesesForNegative: true })}
                          </option>
                        );
                      })}
                    </select>
                  ) : (
                    <select
                      required
                      value={partyId}
                      onChange={(e) => setPartyId(e.target.value)}
                      className="w-full h-10 text-xs border border-slate-300 rounded-lg px-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                    >
                      <option value="">-- Choose Vendor --</option>
                      {vendors.map((v) => {
                        const vendDue = vendorDueMap.get(v.id)?.totalDue ?? (v.openingBalance || 0);
                        return (
                          <option key={v.id} value={v.id}>
                            {v.code} - {v.name} — Due: {formatBDT(vendDue, { system: company.numberingSystem, symbol: company.currencySymbol, parenthesesForNegative: true })}
                          </option>
                        );
                      })}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {activeTab === 'sales' ? 'Sales Invoice Date' : 'Purchase Invoice Date'}
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full h-10 text-xs border border-slate-300 rounded-lg px-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                  />
                </div>
              </div>

              {/* Selected Customer / Vendor Due Balance Summary */}
              {partyId && (() => {
                const isSales = activeTab === 'sales';
                const selectedCust = isSales ? customers.find((c) => c.id === partyId) : undefined;
                const selectedVend = !isSales ? vendors.find((v) => v.id === partyId) : undefined;
                const partyDue = isSales
                  ? (customerDueMap.get(partyId)?.totalDue ?? (selectedCust?.openingBalance || 0))
                  : (vendorDueMap.get(partyId)?.totalDue ?? (selectedVend?.openingBalance || 0));
                const projectedDue = partyDue + dueAmount;
                const creditLimit = selectedCust?.creditLimit || 0;
                const creditDays = isSales ? selectedCust?.creditDays : selectedVend?.creditDays;
                const overLimit = isSales && creditLimit > 0 && projectedDue > creditLimit;

                return (
                  <div className={`px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
                    partyDue > 0
                      ? 'bg-rose-50/70 border-rose-200'
                      : partyDue < 0
                      ? 'bg-teal-50/70 border-teal-200'
                      : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <div>
                        <span className="text-[11px] font-semibold text-slate-600">
                          {isSales ? 'Customer Previous Due Balance (পূর্ববর্তী বকেয়া): ' : 'Vendor Previous Due Balance (পূর্ববর্তী পাওনা): '}
                        </span>
                        <span className={`font-mono font-black text-sm tabular-nums ${
                          partyDue > 0 ? 'text-rose-700' : partyDue < 0 ? 'text-teal-700' : 'text-emerald-700'
                        }`}>
                          {formatBDT(partyDue, { system: company.numberingSystem, symbol: company.currencySymbol, parenthesesForNegative: true })}
                        </span>
                      </div>

                      {typeof creditDays === 'number' && creditDays > 0 && (
                        <span className="text-[11px] text-slate-500 font-medium">
                          Credit Terms: <strong className="text-slate-700">{creditDays} days</strong>
                        </span>
                      )}

                      {isSales && creditLimit > 0 && (
                        <span className="text-[11px] text-slate-500 font-medium">
                          Credit Limit: <strong className="font-mono text-slate-700">{formatBDT(creditLimit, { system: company.numberingSystem, symbol: company.currencySymbol })}</strong>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-semibold text-slate-600">
                        {isSales ? 'Total Due After Invoice:' : 'Total Payable After Bill:'}
                      </span>
                      <span className={`font-mono font-black text-sm tabular-nums ${
                        overLimit ? 'text-rose-700' : 'text-slate-900'
                      }`}>
                        {formatBDT(projectedDue, { system: company.numberingSystem, symbol: company.currencySymbol, parenthesesForNegative: true })}
                      </span>
                      {overLimit && (
                        <span className="text-[10px] font-bold text-rose-700 bg-rose-100 border border-rose-300 px-2 py-0.5 rounded">
                          Exceeds Limit
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {company.businessFormat === 'logistics'
                      ? 'Consignment Waybill / Challan (কনসাইনমেন্ট ওয়েবিল / চালান নং)'
                      : 'Challan Number (চালানপত্র নং)'}
                  </label>
                  <input
                    type="text"
                    value={challanNo}
                    onChange={(e) => setChallanNo(e.target.value)}
                    placeholder={company.businessFormat === 'logistics' ? 'e.g. WB-2025/9012' : 'e.g. CH-2025/110'}
                    className="w-full h-10 text-xs border border-slate-300 rounded-lg px-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                  />
                </div>
                {activeTab === 'purchase' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Vendor External Bill / Invoice #
                    </label>
                    <input
                      type="text"
                      value={vendorInvoiceNo}
                      onChange={(e) => setVendorInvoiceNo(e.target.value)}
                      placeholder="e.g. VEND-9921"
                      className="w-full h-10 text-xs border border-slate-300 rounded-lg px-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Customer PO / Order Ref # (ঐচ্ছিক)
                    </label>
                    <input
                      type="text"
                      value={vendorInvoiceNo}
                      onChange={(e) => setVendorInvoiceNo(e.target.value)}
                      placeholder="e.g. PO-88912"
                      className="w-full h-10 text-xs border border-slate-300 rounded-lg px-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                    />
                  </div>
                )}
              </div>

              {/* Company Bank Account Selection for Sales Invoice Print */}
              {activeTab === 'sales' && (() => {
                const selectedCompanyBank = companyBankAccounts.find((b) => b.id === invoiceBankAccountId);
                return (
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start space-x-2.5">
                        <div className="w-8 h-8 rounded-lg bg-slate-800 text-white flex items-center justify-center shrink-0">
                          <Landmark className="w-4 h-4" />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-900">
                            Print Bank Account (চালানে প্রদর্শনের জন্য ব্যাংক একাউন্ট)
                          </label>
                          <p className="text-[11px] text-slate-500">
                            Select which company bank account details appear on the printed Sales Invoice (Mushak 6.3).
                          </p>
                        </div>
                      </div>
                      <div className="sm:w-80 shrink-0">
                        <select
                          value={invoiceBankAccountId}
                          onChange={(e) => setInvoiceBankAccountId(e.target.value)}
                          className="w-full h-9 text-xs font-semibold border border-slate-300 rounded-lg px-2.5 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        >
                          <option value="">-- Do Not Show Bank Details on Print --</option>
                          {companyBankAccounts.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.bankName} — {b.accountNumber} ({b.branchName || 'Main'}){b.isDefault ? ' [Default]' : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {companyBankAccounts.length === 0 ? (
                      <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                        No company bank accounts configured yet. Add bank accounts in{' '}
                        <span className="font-bold">Account Setup &rarr; Company Identity &amp; Statutory Registration (Bangladesh)</span>.
                      </div>
                    ) : selectedCompanyBank ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] bg-white border border-slate-200 rounded-lg p-2.5">
                        <div>
                          <span className="text-slate-500">Bank &amp; Branch: </span>
                          <span className="font-bold text-slate-900">
                            {selectedCompanyBank.bankName}
                            {selectedCompanyBank.branchName ? ` (${selectedCompanyBank.branchName})` : ''}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500">A/C Title: </span>
                          <span className="font-semibold text-slate-900">{selectedCompanyBank.accountName}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">A/C No: </span>
                          <span className="font-mono font-bold text-emerald-800">{selectedCompanyBank.accountNumber}</span>
                          {selectedCompanyBank.routingNumber ? (
                            <span className="text-slate-500 font-mono"> • Routing: {selectedCompanyBank.routingNumber}</span>
                          ) : null}
                          {selectedCompanyBank.swiftCode ? (
                            <span className="text-slate-500 font-mono uppercase">
                              {' '}• SWIFT: {selectedCompanyBank.swiftCode.trim().toUpperCase()}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })()}

              {/* Multi-Currency & Exchange Rate Selection Bar */}
              <div className="p-3.5 bg-slate-50 border border-slate-200/90 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#0b1220] text-white flex items-center justify-center shrink-0">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <span>Billing Currency (বিলিং মুদ্রা)</span>
                      {currency !== 'BDT' ? (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-700 text-white uppercase tracking-wider">
                          Foreign Currency
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-500">
                          · Base Currency (৳)
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      All double-entry general ledger vouchers will auto-convert to statutory BDT (৳) at your specified rate.
                    </div>
                  </div>
                </div>

                <div className="flex items-end gap-3 self-start md:self-auto shrink-0">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
                      Currency
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => {
                        const cCode = e.target.value as any;
                        setCurrency(cCode);
                        const found = SUPPORTED_CURRENCIES.find((c) => c.code === cCode);
                        if (found) setExchangeRate(found.defaultRate);
                      }}
                      className="h-9 text-xs font-bold bg-white border border-slate-300 rounded-lg px-3 focus:ring-2 focus:ring-emerald-500 focus:outline-none min-w-[190px]"
                    >
                      {SUPPORTED_CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {currency !== 'BDT' && (
                    <div className="shrink-0">
                      <label className="block text-[11px] font-bold text-emerald-800 uppercase tracking-wide mb-1 whitespace-nowrap">
                        Exchange Rate (1 {currency} = ৳)
                      </label>
                      <div className="flex items-center h-9">
                        <span className="h-9 px-3 bg-emerald-100 border border-r-0 border-emerald-300 rounded-l-lg text-xs font-bold text-emerald-800 flex items-center justify-center font-mono">
                          ৳
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={exchangeRate}
                          onChange={(e) => setExchangeRate(parseFloat(e.target.value) || 1)}
                          className="w-28 h-9 text-xs font-mono font-bold bg-white border border-emerald-300 rounded-r-lg px-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          placeholder="122.50"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Items Line Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Invoice Items &amp; NBR VAT Breakdown
                  </span>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center space-x-1"
                  >
                    <span>+ Add Product/Service Line</span>
                  </button>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
                  <table className="w-full text-left text-xs min-w-[720px] table-fixed">
                    <colgroup>
                      <col className="w-auto min-w-[200px]" />
                      <col className="w-28" />
                      <col className="w-24" />
                      <col className="w-32" />
                      <col className="w-20" />
                      <col className="w-32" />
                      <col className="w-10" />
                    </colgroup>
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px] tracking-wider">
                        <th className="py-2.5 px-3 text-left">Description</th>
                        <th className="py-2.5 px-2 text-center text-slate-900 font-black">Quantity (পরিমাণ)</th>
                        <th className="py-2.5 px-2 text-center">Unit</th>
                        <th className="py-2.5 px-2 text-right">Price ({currSymbol})</th>
                        <th className="py-2.5 px-2 text-center">VAT %</th>
                        <th className="py-2.5 px-2 text-right">Total ({currSymbol})</th>
                        <th className="py-2.5 px-1 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {items.map((item, idx) => (
                        <tr key={item.id} className="hover:bg-slate-50/60 transition">
                          <td className="py-2 px-2.5 align-middle">
                            <input
                              type="text"
                              required
                              placeholder="Product or service description"
                              value={item.description}
                              onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                              className="w-full h-9 text-xs border border-slate-300 rounded-lg px-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                            />
                          </td>
                          <td className="py-2 px-2.5 align-middle">
                            <input
                              type="number"
                              min="0.01"
                              step="any"
                              value={item.qty}
                              onChange={(e) => handleItemChange(idx, 'qty', parseFloat(e.target.value) || 0)}
                              className="w-full h-9 text-sm font-black text-center text-slate-900 border-2 border-emerald-500/60 bg-emerald-50/20 hover:border-emerald-500 focus:border-emerald-600 rounded-lg px-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono"
                              placeholder="1"
                            />
                          </td>
                          <td className="py-2 px-2.5 align-middle">
                            <select
                              value={item.unit}
                              onChange={(e) => handleItemChange(idx, 'unit', e.target.value)}
                              className="w-full h-9 text-xs text-center border border-slate-300 rounded-lg px-1.5 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none font-medium"
                            >
                              <option value="Pcs">Pcs</option>
                              <option value="Units">Units</option>
                              <option value="Sets">Sets</option>
                              <option value="Kg">Kg</option>
                              <option value="Boxes">Boxes</option>
                              <option value="Month">Month</option>
                              <option value="Year">Year</option>
                            </select>
                          </td>
                          <td className="py-2 px-2.5 align-middle">
                            <div className="relative flex items-center">
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={item.unitPrice === 0 ? '' : item.unitPrice}
                                onChange={(e) => handleItemChange(idx, 'unitPrice', parseFloat(e.target.value) || 0)}
                                placeholder="0.00"
                                className="w-full h-9 text-xs text-right font-mono font-bold border border-slate-300 rounded-lg pl-6 pr-2.5 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none placeholder:text-right"
                              />
                              <span className="absolute left-2 text-[11px] font-bold text-slate-400 font-mono pointer-events-none">
                                {currSymbol}
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-2.5 align-middle">
                            <select
                              value={item.vatPercent}
                              onChange={(e) => handleItemChange(idx, 'vatPercent', parseFloat(e.target.value) || 0)}
                              className="w-full h-9 text-xs text-center border border-slate-300 rounded-lg px-1 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none font-bold"
                            >
                              <option value="15">15%</option>
                              <option value="10">10%</option>
                              <option value="7.5">7.5%</option>
                              <option value="5">5%</option>
                              <option value="0">0%</option>
                            </select>
                          </td>
                          <td className="py-2 px-2.5 align-middle text-right">
                            <div className="h-9 flex items-center justify-end font-mono font-bold text-slate-900 text-xs pr-1">
                              <span>{currSymbol} {(item.amount + item.vatAmount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                          </td>
                          <td className="py-2 px-1 align-middle text-center">
                            <div className="h-9 flex items-center justify-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(idx)}
                                disabled={items.length <= 1}
                                className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition disabled:opacity-30 disabled:cursor-not-allowed"
                                title="Remove line item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Totals Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Notes / Terms</label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Delivery instructions, bank transfer account, etc."
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                    />
                  </div>

                  {currency !== 'BDT' ? (
                    <div className="p-3 bg-blue-50/80 border border-blue-200 rounded-xl text-xs space-y-2">
                      <div className="text-[11px] font-bold text-blue-900 flex items-center justify-between pb-1 border-b border-blue-200/70">
                        <span>Statutory Accounting Equivalent (বাংলাদেশী টাকা)</span>
                        <span className="font-mono bg-blue-100 text-blue-800 px-2 py-0.5 rounded text-[10px] font-bold">
                          @ ৳ {rate.toFixed(2)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px] pt-0.5">
                        <div className="text-slate-600">
                          <span>Subtotal BDT: </span>
                          <span className="font-mono font-bold text-slate-800">
                            ৳ {subTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="text-slate-600">
                          <span>VAT BDT: </span>
                          <span className="font-mono font-bold text-emerald-700">
                            ৳ {totalVat.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between font-mono font-bold text-blue-950 pt-1 border-t border-blue-200/70">
                        <span>Mushak & Accounting BDT:</span>
                        <span className="text-sm font-black text-blue-900">
                          ৳ {grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-xl text-xs space-y-1.5">
                      <div className="text-[11px] font-bold text-emerald-900 flex items-center justify-between pb-1 border-b border-emerald-200/70">
                        <span>NBR Mushak 6.3 Standard (মূসক ৬.৩ চালান)</span>
                        <span className="font-mono bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded text-[10px] font-bold">
                          Base Currency ৳
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Calculated in Bangladesh statutory currency (BDT ৳) compliant with National Board of Revenue VAT guidelines. Double-entry vouchers post automatically on record.
                      </p>
                    </div>
                  )}
                </div>

                <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-2 text-xs shadow-xs">
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="font-medium">Subtotal (করযোগ্য মূল্য):</span>
                    <span className="font-mono font-bold text-slate-900 text-sm">
                      {currSymbol} {enteredSubTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600">
                    <span className="font-medium">Total NBR VAT (মূসক):</span>
                    <span className="font-mono font-bold text-emerald-700 text-sm">
                      {currSymbol} {enteredVat.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-900 font-extrabold text-sm border-t border-slate-200 pt-2 pb-0.5">
                    <span className="flex items-center gap-1.5">
                      <span>Grand Total Payable:</span>
                      {currency !== 'BDT' && (
                        <span className="text-[10px] px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded font-black">
                          {currency}
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-base font-black text-slate-950">
                      {currSymbol} {enteredGrandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                    <span className="font-semibold text-slate-700">Paid Amount (পরিশোধিত):</span>
                    <div className="flex items-center w-36">
                      <span className="h-8 px-2.5 bg-slate-100 border border-r-0 border-slate-300 rounded-l-md text-xs font-bold text-slate-600 font-mono flex items-center justify-center shrink-0">
                        {currSymbol}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={paidAmount === 0 ? '' : paidAmount}
                        onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)}
                        className="w-full h-8 text-right text-xs font-mono font-bold border border-slate-300 rounded-r-md px-2 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none placeholder:text-right"
                        placeholder="0.00"
                      />
                    </div>
                  </div>

                  {paidAmount > 0 && (
                    <div className="p-2.5 bg-emerald-50/80 border border-emerald-200 rounded-lg space-y-2 mt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-emerald-950 uppercase">Payment Channel:</span>
                        <select
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value)}
                          className="text-[11px] font-bold border border-slate-300 rounded-md p-1 bg-white focus:outline-none"
                        >
                          <option value="Bank Payment">Bank Payment (ব্যাংক)</option>
                          <option value="Cheque">Cheque (চেক)</option>
                          <option value="BEFTN">BEFTN (ইএফটি)</option>
                          <option value="Cash">Cash (নগদ)</option>
                          <option value="bKash">bKash Merchant</option>
                        </select>
                      </div>

                      {(paymentMethod === 'Bank Payment' ||
                        paymentMethod === 'Cheque' ||
                        paymentMethod === 'BEFTN') && (
                        <div className="space-y-1 pt-1">
                          <label className="block text-[10px] font-bold text-slate-700">
                            Cheque / Transfer Reference (ঐচ্ছিক):
                          </label>
                          <input
                            type="text"
                            placeholder="Cheque / Transfer Ref # (Optional)"
                            value={chequeRef}
                            onChange={(e) => setChequeRef(e.target.value)}
                            className="w-full text-xs border border-slate-300 rounded-md p-1.5 bg-white focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between font-bold border-t border-slate-200 pt-2">
                    <span className={enteredDueAmount > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                      Balance Due (অবশিষ্ট বকেয়া):
                    </span>
                    <span className={`font-mono text-sm ${enteredDueAmount > 0 ? 'text-rose-700 font-black' : 'text-emerald-700 font-extrabold'}`}>
                      {currSymbol} {enteredDueAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Recording Option Card */}
              <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-1.5">
                <label className="flex items-center space-x-2.5 text-xs font-bold text-emerald-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={recordImmediately}
                    onChange={(e) => setRecordImmediately(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span className="flex items-center">
                    <BookOpen className="w-4 h-4 text-emerald-700 mr-1.5" />
                    Record to Accounting Ledger Immediately (স্বয়ংক্রিয়ভাবে সাধারণ জাবেদায় রেকর্ড করুন)
                  </span>
                </label>
                <p className="text-[11px] text-emerald-800 pl-6.5 leading-relaxed">
                  {recordImmediately
                    ? "When checked, saving will immediately post double-entry vouchers (JV & payment) into your General Ledger, Trial Balance, and Profit & Loss."
                    : "When unchecked, this invoice will be saved as a Draft. You can review it and click 'Record' later whenever you are ready to hit accounting."}
                </p>
              </div>

              {formError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setEditingDocId(null);
                    setEditingDocNo(null);
                    setShowAddModal(false);
                  }}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-5 py-2 text-white rounded-lg text-xs font-bold shadow-md flex items-center space-x-1.5 transition ${
                    recordImmediately ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-slate-700 hover:bg-slate-600'
                  }`}
                >
                  <FileCheck className="w-4 h-4" />
                  <span>
                    {editingDocId
                      ? recordImmediately
                        ? `Update & Record ${activeTab === 'sales' ? 'Invoice' : 'Bill'} (হিসাবভুক্ত করুন)`
                        : `Update Draft ${activeTab === 'sales' ? 'Invoice' : 'Bill'} (খসড়া আপডেট)`
                      : recordImmediately
                        ? `Save & Record ${activeTab === 'sales' ? 'Invoice' : 'Bill'} (হিসাবভুক্ত করুন)`
                        : `Save as Draft ${activeTab === 'sales' ? 'Invoice' : 'Bill'} (খসড়া সংরক্ষণ)`}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingDoc && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-base font-bold text-rose-700 mb-2 flex items-center">
              <Trash2 className="w-5 h-5 mr-2" />
              Delete {deletingDoc.type === 'sales' ? 'Sales Invoice' : 'Purchase Bill'}
            </h3>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Are you sure you want to permanently delete {deletingDoc.type === 'sales' ? 'sales invoice' : 'purchase bill'}{' '}
              <strong className="text-slate-900">{deletingDoc.no}</strong>?
              This will automatically remove its corresponding double-entry accounting journals and keep reports synchronized.
            </p>
            <div className="flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setDeletingDoc(null)}
                className="px-3.5 py-1.5 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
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
