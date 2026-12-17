import { 
  Voucher, 
  VoucherEntry, 
  SalesInvoice, 
  PurchaseInvoice, 
  MoneyReceipt, 
  AccountHead, 
  CompanyProfile, 
  FinancialYear, 
  BankBranch,
  Customer,
  Vendor
} from '../types';

/**
 * Finds account heads by standard Bangladeshi accounting codes with fallback searches
 */
export function getStandardAccounts(accounts: AccountHead[]) {
  // 1130 Accounts Receivable (Trade Debtors Control)
  const arAccount = 
    accounts.find((a) => a.code === '1130') || 
    accounts.find((a) => a.category === 'current_asset' && a.name.toLowerCase().includes('receivable')) || 
    accounts.find((a) => a.type === 'asset') || 
    accounts[0];

  // 4100 Sales Revenue (Operating Revenue)
  const salesAccount = 
    accounts.find((a) => a.code === '4100') || 
    accounts.find((a) => a.type === 'revenue') || 
    accounts[0];

  // 2120 NBR VAT Payable (Mushak 6.3 Output VAT)
  const vatPayableAccount = 
    accounts.find((a) => a.code === '2120') || 
    accounts.find((a) => a.name.toLowerCase().includes('vat payable')) || 
    accounts.find((a) => a.name.toLowerCase().includes('vat')) || 
    accounts[0];

  // 2110 Accounts Payable (Trade Creditors Control)
  const apAccount = 
    accounts.find((a) => a.code === '2110') || 
    accounts.find((a) => a.category === 'current_liability' && a.name.toLowerCase().includes('payable')) || 
    accounts.find((a) => a.type === 'liability') || 
    accounts[0];

  // 5110 or 5100 Merchandise Purchases (Direct Expense / COGS)
  const purchaseAccount = 
    accounts.find((a) => a.code === '5110') || 
    accounts.find((a) => a.code === '5100') || 
    accounts.find((a) => a.category === 'direct_expense') || 
    accounts.find((a) => a.type === 'expense') || 
    accounts[0];

  // 1150 Input VAT / Advance Income Tax / VAT Receivable
  const vatInputAccount = 
    accounts.find((a) => a.code === '1150') || 
    accounts.find((a) => a.code === '2120') || 
    accounts[0];

  // 1110 Cash in Hand
  const cashAccount = 
    accounts.find((a) => a.code === '1110') || 
    accounts.find((a) => a.isBankOrCash && a.name.toLowerCase().includes('cash')) || 
    accounts.find((a) => a.isBankOrCash) || 
    accounts[0];

  // 1120 Default Bank Account (Dutch-Bangla Bank)
  const defaultBankAccount = 
    accounts.find((a) => a.code === '1120') || 
    accounts.find((a) => a.isBankOrCash && a.name.toLowerCase().includes('bank')) || 
    accounts.find((a) => a.isBankOrCash) || 
    cashAccount;

  // 6180 Discount Allowed
  const discountAccount = 
    accounts.find((a) => a.code === '6180') || 
    accounts.find((a) => a.name.toLowerCase().includes('discount')) || 
    accounts[0];

  // 1150 Advance Income Tax (AIT / TDS)
  const aitAccount = 
    accounts.find((a) => a.code === '1150') || 
    accounts.find((a) => a.name.toLowerCase().includes('tax') || a.name.toLowerCase().includes('ait')) || 
    accounts[0];

  // 1160 VDS Receivable / Inventory
  const vdsAccount = 
    accounts.find((a) => a.code === '1160') || 
    accounts.find((a) => a.name.toLowerCase().includes('vds')) || 
    accounts[0];

  return {
    arAccount,
    salesAccount,
    vatPayableAccount,
    apAccount,
    purchaseAccount,
    vatInputAccount,
    cashAccount,
    defaultBankAccount,
    discountAccount,
    aitAccount,
    vdsAccount,
  };
}

/**
 * Generate Auto Journal Vouchers for a Sales Invoice
 * 1. Journal Voucher (JV): Debit Accounts Receivable, Credit Sales Revenue, Credit NBR VAT Payable
 * 2. Receipt Voucher (RV): If paidAmount > 0, Debit Cash/Bank, Credit Accounts Receivable
 */
export function generateSalesInvoiceJournals(
  inv: SalesInvoice,
  accounts: AccountHead[],
  activeFY?: FinancialYear,
  bankBranches: BankBranch[] = []
): Voucher[] {
  const std = getStandardAccounts(accounts);
  const fyId = inv.financialYearId || activeFY?.id || 'fy-current';
  const vouchers: Voucher[] = [];

  // --- 1. Primary Sales Journal Voucher (JV) ---
  const jvEntries: VoucherEntry[] = [
    // Line 1: Debit Accounts Receivable (Grand Total)
    {
      id: `ent-${inv.id}-jv-dr-ar`,
      accountId: std.arAccount.id,
      accountCode: std.arAccount.code,
      accountName: std.arAccount.name,
      debit: Number(inv.grandTotal) || 0,
      credit: 0,
      description: `Sales Invoice #${inv.invoiceNo} issued to ${inv.customerName}`,
      subLedgerType: 'customer',
      subLedgerId: inv.customerId,
      subLedgerName: inv.customerName,
    },
    // Line 2: Credit Sales Revenue (SubTotal / Net Sales)
    {
      id: `ent-${inv.id}-jv-cr-sales`,
      accountId: std.salesAccount.id,
      accountCode: std.salesAccount.code,
      accountName: std.salesAccount.name,
      debit: 0,
      credit: Number(inv.subTotal) || 0,
      description: `Sales Revenue on Invoice #${inv.invoiceNo}`,
      subLedgerType: null,
    },
  ];

  // Line 3: Credit NBR VAT Payable if totalVat > 0
  if (inv.totalVat && inv.totalVat > 0) {
    jvEntries.push({
      id: `ent-${inv.id}-jv-cr-vat`,
      accountId: std.vatPayableAccount.id,
      accountCode: std.vatPayableAccount.code,
      accountName: std.vatPayableAccount.name,
      debit: 0,
      credit: Number(inv.totalVat),
      description: `NBR VAT (Mushak 6.3) Collection on Invoice #${inv.invoiceNo}`,
      subLedgerType: null,
    });
  }

  const jvVoucher: Voucher = {
    id: `vch-auto-jv-${inv.id}`,
    voucherNo: `JV-${inv.invoiceNo}`,
    type: 'journal',
    date: inv.date,
    referenceNo: inv.invoiceNo,
    partyType: 'customer',
    partyId: inv.customerId,
    partyName: inv.customerName,
    narration: `[AUTO JOURNAL] Sales Tax Invoice #${inv.invoiceNo} issued to ${inv.customerName}${inv.challanNo ? ` (Mushak 6.3 Challan: ${inv.challanNo})` : ''}${inv.currency && inv.currency !== 'BDT' ? ` [Currency: ${inv.currency} @ ${inv.exchangeRate || 1} BDT]` : ''}`,
    entries: jvEntries,
    totalAmount: Number(inv.grandTotal) || 0,
    preparedBy: 'FinTrix Invoicing Engine',
    checkedBy: 'Auto Journal Posting',
    approvedBy: 'System Verified',
    vatDeducted: inv.totalVat,
    financialYearId: fyId,
    sourceType: 'sales_invoice',
    sourceId: inv.id,
    sourceDocNo: inv.invoiceNo,
    createdAt: inv.recordedAt,
  };

  vouchers.push(jvVoucher);

  // --- 2. Immediate Payment Receipt Voucher (RV) if immediate paid > 0 ---
  const immediatePaid =
    inv.initialPaidAmount !== undefined
      ? Number(inv.initialPaidAmount) || 0
      : Number(inv.paidAmount) || 0;

  if (immediatePaid > 0) {
    // Find payment deposited account
    let depositAccount = std.defaultBankAccount;
    if (inv.paymentMethod && inv.paymentMethod.toLowerCase().includes('cash')) {
      depositAccount = std.cashAccount;
    }

    const rvEntries: VoucherEntry[] = [
      // Line 1: Debit Cash or Bank Account
      {
        id: `ent-${inv.id}-rv-dr-cashbank`,
        accountId: depositAccount.id,
        accountCode: depositAccount.code,
        accountName: depositAccount.name,
        debit: immediatePaid,
        credit: 0,
        description: `Immediate payment received on Invoice #${inv.invoiceNo}`,
        subLedgerType: null,
        subLedgerName: depositAccount.name,
      },
      // Line 2: Credit Accounts Receivable
      {
        id: `ent-${inv.id}-rv-cr-ar`,
        accountId: std.arAccount.id,
        accountCode: std.arAccount.code,
        accountName: std.arAccount.name,
        debit: 0,
        credit: immediatePaid,
        description: `Collection against Invoice #${inv.invoiceNo}`,
        subLedgerType: 'customer',
        subLedgerId: inv.customerId,
        subLedgerName: inv.customerName,
      },
    ];

    const rvVoucher: Voucher = {
      id: `vch-auto-rv-${inv.id}`,
      voucherNo: `RV-${inv.invoiceNo}`,
      type: 'receipt',
      date: inv.date,
      referenceNo: inv.invoiceNo,
      partyType: 'customer',
      partyId: inv.customerId,
      partyName: inv.customerName,
      paymentMode: inv.paymentMethod?.toLowerCase().includes('cash') ? 'cash' : 'bank',
      narration: `[AUTO JOURNAL] Immediate collection on Sales Invoice #${inv.invoiceNo} from ${inv.customerName} [${inv.paymentMethod || 'Bank Payment'}]`,
      entries: rvEntries,
      totalAmount: immediatePaid,
      preparedBy: 'FinTrix Invoicing Engine',
      checkedBy: 'Auto Journal Posting',
      approvedBy: 'System Verified',
      financialYearId: fyId,
      sourceType: 'sales_invoice',
      sourceId: inv.id,
      sourceDocNo: inv.invoiceNo,
      createdAt: inv.recordedAt,
    };

    vouchers.push(rvVoucher);
  }

  return vouchers;
}

/**
 * Generate Auto Journal Vouchers for a Purchase Invoice (Bill)
 * 1. Journal Voucher (JV): Debit Merchandise Purchases, Debit Input VAT, Credit Accounts Payable
 * 2. Payment Voucher (PV): If paidAmount > 0, Debit Accounts Payable, Credit Cash/Bank
 */
export function generatePurchaseInvoiceJournals(
  bill: PurchaseInvoice,
  accounts: AccountHead[],
  activeFY?: FinancialYear,
  bankBranches: BankBranch[] = []
): Voucher[] {
  const std = getStandardAccounts(accounts);
  const fyId = bill.financialYearId || activeFY?.id || 'fy-current';
  const vouchers: Voucher[] = [];

  // --- 1. Primary Purchase Journal Voucher (JV) ---
  const jvEntries: VoucherEntry[] = [
    // Line 1: Debit Merchandise Purchases (SubTotal)
    {
      id: `ent-${bill.id}-jv-dr-purchase`,
      accountId: std.purchaseAccount.id,
      accountCode: std.purchaseAccount.code,
      accountName: std.purchaseAccount.name,
      debit: Number(bill.subTotal) || 0,
      credit: 0,
      description: `Merchandise Purchases against Bill #${bill.billNo}`,
      subLedgerType: null,
    },
  ];

  // Line 2: Debit Input VAT if totalVat > 0
  if (bill.totalVat && bill.totalVat > 0) {
    jvEntries.push({
      id: `ent-${bill.id}-jv-dr-vat`,
      accountId: std.vatInputAccount.id,
      accountCode: std.vatInputAccount.code,
      accountName: std.vatInputAccount.name,
      debit: Number(bill.totalVat),
      credit: 0,
      description: `Input VAT paid on Bill #${bill.billNo}`,
      subLedgerType: null,
    });
  }

  // Line 3: Credit Accounts Payable (Grand Total)
  jvEntries.push({
    id: `ent-${bill.id}-jv-cr-ap`,
    accountId: std.apAccount.id,
    accountCode: std.apAccount.code,
    accountName: std.apAccount.name,
    debit: 0,
    credit: Number(bill.grandTotal) || 0,
    description: `Payable liability to ${bill.vendorName} (Bill #${bill.billNo})`,
    subLedgerType: 'vendor',
    subLedgerId: bill.vendorId,
    subLedgerName: bill.vendorName,
  });

  const jvVoucher: Voucher = {
    id: `vch-auto-jv-${bill.id}`,
    voucherNo: `JV-${bill.billNo}`,
    type: 'journal',
    date: bill.date,
    referenceNo: bill.billNo,
    partyType: 'vendor',
    partyId: bill.vendorId,
    partyName: bill.vendorName,
    narration: `[AUTO JOURNAL] Purchase Bill #${bill.billNo} from ${bill.vendorName}${bill.vendorInvoiceNo ? ` [Supplier Inv: ${bill.vendorInvoiceNo}]` : ''}${bill.currency && bill.currency !== 'BDT' ? ` [Currency: ${bill.currency} @ ${bill.exchangeRate || 1} BDT]` : ''}`,
    entries: jvEntries,
    totalAmount: Number(bill.grandTotal) || 0,
    preparedBy: 'FinTrix Invoicing Engine',
    checkedBy: 'Auto Journal Posting',
    approvedBy: 'System Verified',
    vatDeducted: bill.totalVat,
    financialYearId: fyId,
    sourceType: 'purchase_invoice',
    sourceId: bill.id,
    sourceDocNo: bill.billNo,
    createdAt: bill.recordedAt,
  };

  vouchers.push(jvVoucher);

  // --- 2. Immediate Payment Voucher (PV) if immediate paid > 0 ---
  const immediatePaid =
    bill.initialPaidAmount !== undefined
      ? Number(bill.initialPaidAmount) || 0
      : Number(bill.paidAmount) || 0;

  if (immediatePaid > 0) {
    let paymentAccount = std.defaultBankAccount;
    if (bill.paymentMethod && bill.paymentMethod.toLowerCase().includes('cash')) {
      paymentAccount = std.cashAccount;
    }

    const pvEntries: VoucherEntry[] = [
      // Line 1: Debit Accounts Payable
      {
        id: `ent-${bill.id}-pv-dr-ap`,
        accountId: std.apAccount.id,
        accountCode: std.apAccount.code,
        accountName: std.apAccount.name,
        debit: immediatePaid,
        credit: 0,
        description: `Immediate payment settled against Bill #${bill.billNo}`,
        subLedgerType: 'vendor',
        subLedgerId: bill.vendorId,
        subLedgerName: bill.vendorName,
      },
      // Line 2: Credit Cash or Bank Account
      {
        id: `ent-${bill.id}-pv-cr-cashbank`,
        accountId: paymentAccount.id,
        accountCode: paymentAccount.code,
        accountName: paymentAccount.name,
        debit: 0,
        credit: immediatePaid,
        description: `Disbursement for Bill #${bill.billNo} to ${bill.vendorName}`,
        subLedgerType: null,
        subLedgerName: paymentAccount.name,
      },
    ];

    const pvVoucher: Voucher = {
      id: `vch-auto-pv-${bill.id}`,
      voucherNo: `PV-${bill.billNo}`,
      type: 'payment',
      date: bill.date,
      referenceNo: bill.billNo,
      partyType: 'vendor',
      partyId: bill.vendorId,
      partyName: bill.vendorName,
      paymentMode: bill.paymentMethod?.toLowerCase().includes('cash') ? 'cash' : 'bank',
      narration: `[AUTO JOURNAL] Immediate settlement for Purchase Bill #${bill.billNo} to ${bill.vendorName} [${bill.paymentMethod || 'Bank Payment'}]`,
      entries: pvEntries,
      totalAmount: immediatePaid,
      preparedBy: 'FinTrix Invoicing Engine',
      checkedBy: 'Auto Journal Posting',
      approvedBy: 'System Verified',
      financialYearId: fyId,
      sourceType: 'purchase_invoice',
      sourceId: bill.id,
      sourceDocNo: bill.billNo,
      createdAt: bill.recordedAt,
    };

    vouchers.push(pvVoucher);
  }

  return vouchers;
}

/**
 * Generate Auto Journal Voucher for a Money Receipt
 * Receipt Voucher (RV):
 *   Debit Deposited Bank or Cash Account (netAmount)
 *   Debit Discount Allowed (if > 0)
 *   Debit Advance Income Tax / AIT Receivable (if > 0)
 *   Debit VDS Receivable (if > 0)
 *   Credit Accounts Receivable (gross amount)
 */
export function generateMoneyReceiptJournal(
  mr: MoneyReceipt,
  accounts: AccountHead[],
  activeFY?: FinancialYear,
  bankBranches: BankBranch[] = []
): Voucher {
  const std = getStandardAccounts(accounts);
  const fyId = mr.financialYearId || activeFY?.id || 'fy-current';

  // Deposited bank/cash head
  const depositHead = 
    accounts.find((a) => a.id === mr.bankAccountId) || 
    accounts.find((a) => a.code === '1120') || 
    std.defaultBankAccount;

  const entries: VoucherEntry[] = [
    // Line 1: Debit Deposited Bank or Cash Account (Net Cash/Bank Amount)
    {
      id: `ent-${mr.id}-rv-dr-net`,
      accountId: depositHead.id,
      accountCode: depositHead.code,
      accountName: depositHead.name,
      debit: Number(mr.netAmount) || 0,
      credit: 0,
      description: `Deposited via Money Receipt #${mr.mrNo} (${mr.paymentMode.toUpperCase()})`,
      subLedgerType: 'bank',
      subLedgerId: mr.bankBranchId,
      subLedgerName: depositHead.name,
    },
  ];

  // Line 2: Debit Discount Allowed (if any)
  if (mr.discountAllowed && mr.discountAllowed > 0) {
    entries.push({
      id: `ent-${mr.id}-rv-dr-disc`,
      accountId: std.discountAccount.id,
      accountCode: std.discountAccount.code,
      accountName: std.discountAccount.name,
      debit: Number(mr.discountAllowed),
      credit: 0,
      description: `Discount Allowed against MR #${mr.mrNo}`,
      subLedgerType: null,
    });
  }

  // Line 3: Debit TDS / AIT Deducted at Source (if any)
  if (mr.taxDeducted && mr.taxDeducted > 0) {
    entries.push({
      id: `ent-${mr.id}-rv-dr-ait`,
      accountId: std.aitAccount.id,
      accountCode: std.aitAccount.code,
      accountName: std.aitAccount.name,
      debit: Number(mr.taxDeducted),
      credit: 0,
      description: `TDS / AIT Withheld by Customer against MR #${mr.mrNo}`,
      subLedgerType: null,
    });
  }

  // Line 4: Debit VDS Deducted at Source (if any)
  if (mr.vatDeducted && mr.vatDeducted > 0) {
    entries.push({
      id: `ent-${mr.id}-rv-dr-vds`,
      accountId: std.vdsAccount.id,
      accountCode: std.vdsAccount.code,
      accountName: std.vdsAccount.name,
      debit: Number(mr.vatDeducted),
      credit: 0,
      description: `VDS Withheld by Customer against MR #${mr.mrNo}`,
      subLedgerType: null,
    });
  }

  // Line 5: Credit Accounts Receivable (Gross Amount)
  entries.push({
    id: `ent-${mr.id}-rv-cr-ar`,
    accountId: std.arAccount.id,
    accountCode: std.arAccount.code,
    accountName: std.arAccount.name,
    debit: 0,
    credit: Number(mr.amount) || 0,
    description: `Receipt from ${mr.customerName} (MR #${mr.mrNo})`,
    subLedgerType: 'customer',
    subLedgerId: mr.customerId,
    subLedgerName: mr.customerName,
  });

  const rvVoucher: Voucher = {
    id: mr.linkedVoucherId || `vch-auto-rv-${mr.id}`,
    voucherNo: mr.linkedVoucherNo || `RV-${mr.mrNo}`,
    type: 'receipt',
    date: mr.date,
    referenceNo: mr.mrNo,
    paymentMode: mr.paymentMode,
    chequeNo: mr.chequeNo,
    chequeDate: mr.chequeDate,
    bankName: mr.payerBankName,
    branchName: mr.payerBranchName,
    partyType: 'customer',
    partyId: mr.customerId,
    partyName: mr.customerName,
    narration: `[AUTO JOURNAL] Collection from ${mr.customerName} via Money Receipt #${mr.mrNo}${mr.narration ? ` - ${mr.narration}` : ''}`,
    entries,
    totalAmount: Number(mr.amount) || 0,
    preparedBy: mr.preparedBy || 'FinTrix Receipt Engine',
    checkedBy: 'Auto Journal Posting',
    approvedBy: 'System Verified',
    financialYearId: fyId,
    sourceType: 'money_receipt',
    sourceId: mr.id,
    sourceDocNo: mr.mrNo,
    createdAt: mr.createdAt,
  };

  return rvVoucher;
}

/**
 * Synchronize All Transactions (Sales Invoices, Purchase Bills, Money Receipts) into Vouchers
 * - Preserves manual vouchers untouched.
 * - Replaces or creates auto journals for each sales invoice, purchase bill, and money receipt.
 * - Removes auto journals for deleted documents.
 */
export function syncAllTransactionsToJournals(
  currentVouchers: Voucher[],
  salesInvoices: SalesInvoice[],
  purchaseInvoices: PurchaseInvoice[],
  moneyReceipts: MoneyReceipt[],
  accounts: AccountHead[],
  activeFY?: FinancialYear,
  bankBranches: BankBranch[] = []
): Voucher[] {
  // 1. Separate manual vouchers from auto-generated ones
  const manualVouchers = currentVouchers.filter((v) => {
    // If explicitly marked as manual or doesn't have an auto sourceType/sourceId
    if (v.sourceType === 'manual') return true;
    if (v.sourceType === 'sales_invoice' || v.sourceType === 'purchase_invoice' || v.sourceType === 'money_receipt') {
      return false;
    }
    // Check by ID or voucherNo convention
    if (v.id.startsWith('vch-auto-') || v.id.startsWith('vch-mr-')) return false;
    if (v.voucherNo.startsWith('JV-INV-') || v.voucherNo.startsWith('RV-INV-') || 
        v.voucherNo.startsWith('JV-BILL-') || v.voucherNo.startsWith('PV-BILL-') || 
        v.voucherNo.startsWith('RV-MR-')) {
      return false;
    }
    return true;
  });

  const autoVouchers: Voucher[] = [];

  // 2. Generate vouchers for recorded Sales Invoices (only recorded invoices hit accounting)
  for (const inv of salesInvoices) {
    if (inv.isRecorded === false) continue;
    const invJournals = generateSalesInvoiceJournals(inv, accounts, activeFY, bankBranches);
    autoVouchers.push(...invJournals);
  }

  // 3. Generate vouchers for recorded Purchase Invoices (only recorded bills hit accounting)
  for (const bill of purchaseInvoices) {
    if (bill.isRecorded === false) continue;
    const billJournals = generatePurchaseInvoiceJournals(bill, accounts, activeFY, bankBranches);
    autoVouchers.push(...billJournals);
  }

  // 4. Generate vouchers for all active Money Receipts (exclude cancelled)
  for (const mr of moneyReceipts) {
    if (mr.status === 'cancelled') continue;
    const mrJournal = generateMoneyReceiptJournal(mr, accounts, activeFY, bankBranches);
    autoVouchers.push(mrJournal);
  }

  // 5. Preserve bank reconciliation flags on auto-generated voucher entries
  const prevVoucherMap = new Map<string, Voucher>();
  for (const v of currentVouchers) {
    prevVoucherMap.set(v.id, v);
  }

  const preservedAutoVouchers = autoVouchers.map((av) => {
    const prev = prevVoucherMap.get(av.id);
    if (!prev) return av;
    const prevEntriesMap = new Map<string, VoucherEntry>(
      prev.entries.map((pe) => [pe.id, pe])
    );
    let changed = false;
    const nextEntries = av.entries.map((ae) => {
      const prevEntry = prevEntriesMap.get(ae.id);
      if (prevEntry && prevEntry.isReconciled !== undefined) {
        changed = true;
        return {
          ...ae,
          isReconciled: prevEntry.isReconciled,
          reconciledAt: prevEntry.reconciledAt,
        };
      }
      return ae;
    });
    return changed ? { ...av, entries: nextEntries } : av;
  });

  // Return combined list sorted by date descending
  return [...manualVouchers, ...preservedAutoVouchers].sort((a, b) => b.date.localeCompare(a.date));
}

const isAutoGeneratedVoucherForSync = (v: Voucher): boolean => {
  return (
    v.sourceType === 'sales_invoice' ||
    v.sourceType === 'purchase_invoice' ||
    v.sourceType === 'money_receipt' ||
    v.id.startsWith('vch-auto-') ||
    v.id.startsWith('vch-mr-') ||
    v.voucherNo.startsWith('JV-INV-') ||
    v.voucherNo.startsWith('RV-INV-') ||
    v.voucherNo.startsWith('JV-BILL-') ||
    v.voucherNo.startsWith('PV-BILL-') ||
    v.voucherNo.startsWith('RV-MR-')
  );
};

const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

const computeInvoiceStatus = (grandTotal: number, paidAmount: number): 'paid' | 'partial' | 'unpaid' => {
  if (grandTotal > 0 && grandTotal - paidAmount <= 0.01) return 'paid';
  if (paidAmount > 0.009) return 'partial';
  return 'unpaid';
};

/**
 * Reconciles Sales & Purchase Invoice paidAmount, dueAmount, and status live from:
 * - Immediate payment captured on the invoice/bill itself (initialPaidAmount)
 * - Active Money Receipts (linked by invoiceId/invoiceNo or unlinked FIFO for customer)
 * - Manual Receipt / Payment / Journal Vouchers (linked by referenceNo or FIFO for customer/vendor)
 */
export function reconcileInvoicePayments(params: {
  salesInvoices: SalesInvoice[];
  purchaseInvoices: PurchaseInvoice[];
  moneyReceipts: MoneyReceipt[];
  vouchers: Voucher[];
  customers: Customer[];
  vendors: Vendor[];
}): {
  salesInvoices: SalesInvoice[];
  purchaseInvoices: PurchaseInvoice[];
} {
  const { salesInvoices, purchaseInvoices, moneyReceipts, vouchers, customers, vendors } = params;
  const activeMRs = moneyReceipts.filter((mr) => mr.status !== 'cancelled');
  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const vendorMap = new Map(vendors.map((v) => [v.id, v]));

  // Precompute manual vouchers (excluding auto-generated & initial sample settlement vouchers)
  const manualVouchers = vouchers.filter((v) => !isAutoGeneratedVoucherForSync(v));

  // ---------------- SALES INVOICES ----------------
  const salesSettledMap = new Map<string, number>();
  const salesInitialPaidMap = new Map<string, number>();
  const consumedMRIds = new Set<string>();

  // 1. Determine immediate paid amount & explicitly linked Money Receipts per sales invoice
  for (const inv of salesInvoices) {
    const invNoLower = (inv.invoiceNo || '').trim().toLowerCase();
    const linkedMRs = activeMRs.filter(
      (mr) =>
        !consumedMRIds.has(mr.id) &&
        (mr.invoiceId === inv.id ||
          (!mr.invoiceId && Boolean(mr.invoiceNo) && (mr.invoiceNo || '').trim().toLowerCase() === invNoLower))
    );

    const linkedMRSum = linkedMRs.reduce((s, mr) => s + (Number(mr.amount) || 0), 0);
    const immediatePaid =
      inv.initialPaidAmount !== undefined
        ? Math.max(0, Number(inv.initialPaidAmount) || 0)
        : Math.max(0, (Number(inv.paidAmount) || 0) - linkedMRSum);

    salesInitialPaidMap.set(inv.id, round2(immediatePaid));

    if (inv.isRecorded === false) {
      salesSettledMap.set(inv.id, round2(immediatePaid));
    } else {
      linkedMRs.forEach((mr) => consumedMRIds.add(mr.id));
      salesSettledMap.set(inv.id, round2(immediatePaid + linkedMRSum));
    }
  }

  // 2. Group recorded sales invoices by customerId for explicit-ref vouchers & FIFO receipts
  const recordedSalesByCust = new Map<string, SalesInvoice[]>();
  for (const inv of salesInvoices) {
    if (inv.isRecorded === false) continue;
    const list = recordedSalesByCust.get(inv.customerId) || [];
    list.push(inv);
    recordedSalesByCust.set(inv.customerId, list);
  }

  for (const [custId, custInvs] of recordedSalesByCust.entries()) {
    const cust = customerMap.get(custId);
    const custNameLower = (cust?.name || custInvs[0]?.customerName || '').trim().toLowerCase();
    const custCompanyLower = (cust?.companyName || '').trim().toLowerCase();

    // Sort customer's recorded invoices chronologically (oldest first for FIFO)
    const sortedInvs = [...custInvs].sort(
      (a, b) => a.date.localeCompare(b.date) || a.invoiceNo.localeCompare(b.invoiceNo)
    );

    // Remaining customer Money Receipts not directly linked to a specific invoice
    const custActiveMRs = activeMRs.filter((mr) => {
      if (mr.customerId) return mr.customerId === custId;
      const mrCust = (mr.customerName || '').trim().toLowerCase();
      return Boolean(mrCust) && (mrCust === custNameLower || (Boolean(custCompanyLower) && mrCust === custCompanyLower));
    });

    const custMrNos = new Set(custActiveMRs.map((m) => m.mrNo.trim().toLowerCase()));
    let fifoPool = 0;

    for (const mr of custActiveMRs) {
      if (consumedMRIds.has(mr.id)) continue;
      if (mr.receiptType && mr.receiptType !== 'invoice_payment' && mr.receiptType !== 'advance') continue;
      const amt = Number(mr.amount) || 0;
      if (amt > 0) fifoPool += amt;
    }

    // Manual Receipt / Journal vouchers crediting customer AR
    for (const v of manualVouchers) {
      if (v.id === 'vch-3') continue;
      const vPartyLower = (v.partyName || '').trim().toLowerCase();
      const matchesCust =
        (v.partyId === custId && (!v.partyType || v.partyType === 'customer')) ||
        v.entries.some((e) => e.subLedgerId === custId && (!e.subLedgerType || e.subLedgerType === 'customer')) ||
        (!v.partyId &&
          Boolean(vPartyLower) &&
          (vPartyLower === custNameLower || (Boolean(custCompanyLower) && vPartyLower === custCompanyLower)));
      if (!matchesCust) continue;

      if (v.referenceNo && custMrNos.has(v.referenceNo.trim().toLowerCase())) {
        continue;
      }

      const arEntries = v.entries.filter(
        (e) =>
          (!e.subLedgerId || e.subLedgerId === custId) &&
          (!e.subLedgerType || e.subLedgerType === 'customer') &&
          (e.accountCode === '1130' ||
            e.accountId === 'acc-1130' ||
            (e.accountName || '').toLowerCase().includes('accounts receivable') ||
            (e.accountName || '').toLowerCase().includes('trade debtors'))
      );

      const targetEntries =
        arEntries.length > 0
          ? arEntries
          : v.entries.filter((e) => {
              if (e.subLedgerId !== custId) return false;
              const code = e.accountCode || '';
              const name = (e.accountName || '').toLowerCase();
              const isOffset =
                code === '1110' ||
                code === '1115' ||
                /^112\d/.test(code) ||
                code === '1150' ||
                code === '2120' ||
                code === '2130' ||
                code === '2140' ||
                code.startsWith('4') ||
                name.includes('cash in hand') ||
                name.includes('petty cash') ||
                name.includes('vat payable') ||
                name.includes('tds') ||
                name.includes('vds');
              return !isOffset;
            });

      const crTotal = targetEntries.reduce((s, e) => s + (Number(e.credit) || 0), 0);
      if (crTotal <= 0) continue;

      let remainingVoucherCredit = crTotal;

      if (v.settledDocs && v.settledDocs.length > 0) {
        for (const s of v.settledDocs) {
          if (remainingVoucherCredit <= 0) break;
          const sNoLower = (s.docNo || '').trim().toLowerCase();
          const matchedInv = sortedInvs.find(
            (inv) => inv.id === s.docId || (Boolean(sNoLower) && inv.invoiceNo.trim().toLowerCase() === sNoLower)
          );
          if (!matchedInv) continue;
          const currentSettled = salesSettledMap.get(matchedInv.id) || 0;
          const remainingDue = Math.max(0, (Number(matchedInv.grandTotal) || 0) - currentSettled);
          const targetAmt = (Number(s.amount) || 0) > 0 ? Math.min(Number(s.amount), remainingVoucherCredit) : remainingVoucherCredit;
          const applied = Math.min(remainingDue, targetAmt);
          salesSettledMap.set(matchedInv.id, round2(currentSettled + applied));
          remainingVoucherCredit = round2(remainingVoucherCredit - applied);
        }
        fifoPool += Math.max(0, remainingVoucherCredit);
      } else {
        const refTokens = (v.referenceNo || v.sourceDocNo || '')
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean);

        for (const refLower of refTokens) {
          if (remainingVoucherCredit <= 0) break;
          const matchedInv = sortedInvs.find((inv) => inv.invoiceNo.trim().toLowerCase() === refLower);
          if (!matchedInv) continue;
          const currentSettled = salesSettledMap.get(matchedInv.id) || 0;
          const remainingDue = Math.max(0, (Number(matchedInv.grandTotal) || 0) - currentSettled);
          const applied = Math.min(remainingDue, remainingVoucherCredit);
          salesSettledMap.set(matchedInv.id, round2(currentSettled + applied));
          remainingVoucherCredit = round2(remainingVoucherCredit - applied);
        }
        fifoPool += Math.max(0, remainingVoucherCredit);
      }
    }

    // Apply customer FIFO pool to opening balance first (if positive), then oldest recorded invoices
    const openingBal = Math.max(0, Number(cust?.openingBalance) || 0);
    if (openingBal > 0) {
      fifoPool = Math.max(0, fifoPool - openingBal);
    }

    for (const inv of sortedInvs) {
      if (fifoPool <= 0) break;
      const currentSettled = salesSettledMap.get(inv.id) || 0;
      const remainingDue = Math.max(0, (Number(inv.grandTotal) || 0) - currentSettled);
      if (remainingDue <= 0) continue;
      const applied = Math.min(remainingDue, fifoPool);
      salesSettledMap.set(inv.id, round2(currentSettled + applied));
      fifoPool = round2(fifoPool - applied);
    }
  }

  const nextSalesInvoices = salesInvoices.map((inv) => {
    const grandTotal = Number(inv.grandTotal) || 0;
    const initialPaidAmount = salesInitialPaidMap.get(inv.id) ?? round2(Number(inv.paidAmount) || 0);
    const settled = salesSettledMap.get(inv.id) ?? initialPaidAmount;
    const paidAmount = round2(settled);
    const dueAmount = Math.max(0, round2(grandTotal - paidAmount));
    const status = computeInvoiceStatus(grandTotal, paidAmount);
    return {
      ...inv,
      initialPaidAmount,
      paidAmount,
      dueAmount,
      status,
    };
  });

  // ---------------- PURCHASE INVOICES (BILLS) ----------------
  const purchaseSettledMap = new Map<string, number>();
  const purchaseInitialPaidMap = new Map<string, number>();

  for (const bill of purchaseInvoices) {
    const immediatePaid =
      bill.initialPaidAmount !== undefined
        ? Math.max(0, Number(bill.initialPaidAmount) || 0)
        : Math.max(0, Number(bill.paidAmount) || 0);
    purchaseInitialPaidMap.set(bill.id, round2(immediatePaid));
    purchaseSettledMap.set(bill.id, round2(immediatePaid));
  }

  const recordedBillsByVend = new Map<string, PurchaseInvoice[]>();
  for (const bill of purchaseInvoices) {
    if (bill.isRecorded === false) continue;
    const list = recordedBillsByVend.get(bill.vendorId) || [];
    list.push(bill);
    recordedBillsByVend.set(bill.vendorId, list);
  }

  for (const [vendId, vendBills] of recordedBillsByVend.entries()) {
    const vend = vendorMap.get(vendId);
    const vendNameLower = (vend?.name || vendBills[0]?.vendorName || '').trim().toLowerCase();

    const sortedBills = [...vendBills].sort(
      (a, b) => a.date.localeCompare(b.date) || a.billNo.localeCompare(b.billNo)
    );

    let fifoPool = 0;

    for (const v of manualVouchers) {
      if (v.id === 'vch-2') continue;
      const vPartyLower = (v.partyName || '').trim().toLowerCase();
      const matchesVend =
        (v.partyId === vendId && (!v.partyType || v.partyType === 'vendor')) ||
        v.entries.some((e) => e.subLedgerId === vendId && (!e.subLedgerType || e.subLedgerType === 'vendor')) ||
        (!v.partyId && Boolean(vPartyLower) && vPartyLower === vendNameLower);
      if (!matchesVend) continue;

      const apEntries = v.entries.filter(
        (e) =>
          (!e.subLedgerId || e.subLedgerId === vendId) &&
          (!e.subLedgerType || e.subLedgerType === 'vendor') &&
          (e.accountCode === '2110' ||
            e.accountId === 'acc-2110' ||
            (e.accountName || '').toLowerCase().includes('accounts payable') ||
            (e.accountName || '').toLowerCase().includes('trade creditors'))
      );

      const targetEntries =
        apEntries.length > 0
          ? apEntries
          : v.entries.filter((e) => {
              if (e.subLedgerId !== vendId) return false;
              const code = e.accountCode || '';
              const name = (e.accountName || '').toLowerCase();
              const isOffset =
                code === '1110' ||
                code === '1115' ||
                /^112\d/.test(code) ||
                code === '1150' ||
                code === '2120' ||
                code === '2130' ||
                code === '2140' ||
                name.includes('cash in hand') ||
                name.includes('petty cash') ||
                name.includes('vat payable') ||
                name.includes('tds') ||
                name.includes('vds');
              return !isOffset;
            });

      const drTotal = targetEntries.reduce((s, e) => s + (Number(e.debit) || 0), 0);
      if (drTotal <= 0) continue;

      let remainingVoucherDebit = drTotal;

      if (v.settledDocs && v.settledDocs.length > 0) {
        for (const s of v.settledDocs) {
          if (remainingVoucherDebit <= 0) break;
          const sNoLower = (s.docNo || '').trim().toLowerCase();
          const matchedBill = sortedBills.find(
            (b) =>
              b.id === s.docId ||
              (Boolean(sNoLower) &&
                (b.billNo.trim().toLowerCase() === sNoLower ||
                  (Boolean(b.vendorInvoiceNo) && b.vendorInvoiceNo!.trim().toLowerCase() === sNoLower)))
          );
          if (!matchedBill) continue;
          const currentSettled = purchaseSettledMap.get(matchedBill.id) || 0;
          const remainingDue = Math.max(0, (Number(matchedBill.grandTotal) || 0) - currentSettled);
          const targetAmt = (Number(s.amount) || 0) > 0 ? Math.min(Number(s.amount), remainingVoucherDebit) : remainingVoucherDebit;
          const applied = Math.min(remainingDue, targetAmt);
          purchaseSettledMap.set(matchedBill.id, round2(currentSettled + applied));
          remainingVoucherDebit = round2(remainingVoucherDebit - applied);
        }
        fifoPool += Math.max(0, remainingVoucherDebit);
      } else {
        const refTokens = (v.referenceNo || v.sourceDocNo || '')
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean);

        for (const refLower of refTokens) {
          if (remainingVoucherDebit <= 0) break;
          const matchedBill = sortedBills.find(
            (b) =>
              b.billNo.trim().toLowerCase() === refLower ||
              (Boolean(b.vendorInvoiceNo) && b.vendorInvoiceNo!.trim().toLowerCase() === refLower)
          );
          if (!matchedBill) continue;
          const currentSettled = purchaseSettledMap.get(matchedBill.id) || 0;
          const remainingDue = Math.max(0, (Number(matchedBill.grandTotal) || 0) - currentSettled);
          const applied = Math.min(remainingDue, remainingVoucherDebit);
          purchaseSettledMap.set(matchedBill.id, round2(currentSettled + applied));
          remainingVoucherDebit = round2(remainingVoucherDebit - applied);
        }
        fifoPool += Math.max(0, remainingVoucherDebit);
      }
    }

    // Apply vendor FIFO pool to opening balance first (if positive), then oldest recorded bills
    const openingBal = Math.max(0, Number(vend?.openingBalance) || 0);
    if (openingBal > 0) {
      fifoPool = Math.max(0, fifoPool - openingBal);
    }

    for (const bill of sortedBills) {
      if (fifoPool <= 0) break;
      const currentSettled = purchaseSettledMap.get(bill.id) || 0;
      const remainingDue = Math.max(0, (Number(bill.grandTotal) || 0) - currentSettled);
      if (remainingDue <= 0) continue;
      const applied = Math.min(remainingDue, fifoPool);
      purchaseSettledMap.set(bill.id, round2(currentSettled + applied));
      fifoPool = round2(fifoPool - applied);
    }
  }

  const nextPurchaseInvoices = purchaseInvoices.map((bill) => {
    const grandTotal = Number(bill.grandTotal) || 0;
    const initialPaidAmount = purchaseInitialPaidMap.get(bill.id) ?? round2(Number(bill.paidAmount) || 0);
    const settled = purchaseSettledMap.get(bill.id) ?? initialPaidAmount;
    const paidAmount = round2(settled);
    const dueAmount = Math.max(0, round2(grandTotal - paidAmount));
    const status = computeInvoiceStatus(grandTotal, paidAmount);
    return {
      ...bill,
      initialPaidAmount,
      paidAmount,
      dueAmount,
      status,
    };
  });

  return {
    salesInvoices: nextSalesInvoices,
    purchaseInvoices: nextPurchaseInvoices,
  };
}

