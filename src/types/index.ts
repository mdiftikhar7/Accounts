export type BusinessFormat = 'trading' | 'manufacturing' | 'service' | 'contractor' | 'ngo' | 'logistics';
export type NumberingSystem = 'bangladesh' | 'international';
export type VoucherType = 'journal' | 'payment' | 'receipt' | 'contra';
export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
export type AccountCategory = 
  | 'current_asset'
  | 'non_current_asset'
  | 'current_liability'
  | 'long_term_liability'
  | 'capital_equity'
  | 'operating_revenue'
  | 'direct_expense'
  | 'indirect_expense'
  | 'administrative_expense'
  | 'financial_expense';

export type PaymentMode = 'cash' | 'bank' | 'cheque' | 'beftn' | 'rtgs' | 'npsb' | 'bkash' | 'nagad' | 'rocket';

export interface CompanyBankAccount {
  id: string;
  bankName: string;
  branchName: string;
  accountName: string;
  accountNumber: string;
  routingNumber?: string;
  swiftCode?: string;
  accountType?: string;
  isDefault?: boolean;
}

export interface CompanyProfile {
  companyName: string;
  legalName: string;
  tagline?: string;
  tradeLicenseNo: string;
  binNumber: string; // Business Identification Number (13/9 digits in Bangladesh)
  tinNumber: string; // Taxpayer Identification Number
  vatRegistrationNo: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  city: string;
  district: string;
  postalCode: string;
  businessFormat: BusinessFormat;
  currency: string;
  currencySymbol: string;
  numberingSystem: NumberingSystem;
  defaultVatPercent: number; // e.g. 15% standard NBR VAT
  defaultAitPercent: number; // e.g. 5% standard AIT
  logoUrl?: string;
  bankAccounts?: CompanyBankAccount[];
}

export interface FinancialYear {
  id: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  isCurrent: boolean;
  isLocked: boolean;
  retainedEarningsForwarded?: number;
  isRetainedEarningsManual?: boolean;
}

export interface AccountHead {
  id: string;
  code: string; // e.g., 1010, 1020, 2010
  name: string;
  type: AccountType;
  category: AccountCategory;
  parentId?: string | null;
  isBankOrCash?: boolean;
  openingBalance: number;
  openingType: 'debit' | 'credit';
  description?: string;
  isSystem?: boolean;
  headType?: 'general' | 'ledger' | 'sub_ledger';
  status?: 'active' | 'inactive';
}

export interface BankBranch {
  id: string;
  bankName: string; // e.g. Dutch-Bangla Bank PLC
  branchName: string; // e.g. Motijheel Corporate Branch
  routingNumber: string; // 9-digit BD routing number
  accountNumber: string;
  accountType: 'current' | 'savings' | 'snd' | 'cc_od';
  linkedAccountId: string; // COA Head
  openingBalance: number;
  currentBalance?: number;
  swiftCode?: string;
}

export interface Customer {
  id: string;
  code: string;
  name: string;
  companyName: string;
  binNumber?: string;
  tinNumber?: string;
  contactPerson?: string;
  phone: string;
  email: string;
  address: string;
  district: string;
  creditLimit: number;
  creditDays?: number;
  openingBalance: number;
  linkedAccountId: string;
}

export interface Vendor {
  id: string;
  code: string;
  name: string;
  tradeLicenseNo?: string;
  binNumber?: string;
  tinNumber?: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  beftnBankName?: string;
  beftnBranch?: string;
  beftnAccountNo?: string;
  beftnRoutingNo?: string;
  creditDays?: number;
  openingBalance: number;
  linkedAccountId: string;
}

export interface Employee {
  id: string;
  empId: string;
  name: string;
  designation: string;
  department: string;
  phone: string;
  email: string;
  nidNumber: string;
  joiningDate: string;
  salaryAccountNo: string;
  bankOrMfsName: string;
  basicSalary: number;
  houseRent: number;
  medicalAllowance: number;
  conveyanceAllowance: number;
  grossSalary: number;
  status: 'active' | 'resigned' | 'on_leave';
}

export interface VoucherEntry {
  id: string;
  accountId: string;
  accountName?: string;
  accountCode?: string;
  debit: number;
  credit: number;
  description?: string;
  subLedgerType?: 'customer' | 'vendor' | 'employee' | 'bank' | null;
  subLedgerId?: string;
  subLedgerName?: string;
  isReconciled?: boolean;
  reconciledAt?: string;
}

export interface Voucher {
  id: string;
  voucherNo: string; // e.g. "JV-2025-0001", "PV-2025-0001"
  type: VoucherType;
  date: string;
  referenceNo?: string;
  paymentMode?: PaymentMode;
  chequeNo?: string;
  chequeDate?: string;
  bankName?: string;
  branchName?: string;
  partyType?: 'customer' | 'vendor' | 'employee' | 'other';
  partyId?: string;
  partyName?: string;
  narration: string;
  entries: VoucherEntry[];
  totalAmount: number;
  preparedBy: string;
  checkedBy?: string;
  approvedBy?: string;
  vatDeducted?: number;
  aitDeducted?: number;
  financialYearId: string;
  sourceType?: 'manual' | 'sales_invoice' | 'purchase_invoice' | 'money_receipt';
  sourceId?: string;
  sourceDocNo?: string;
  settledDocs?: { docId: string; docNo: string; amount: number }[];
  createdAt?: string;
}

export interface InvoiceItem {
  id: string;
  description: string;
  hsnSacCode?: string; // NBR HSN Code
  qty: number;
  unit: string;
  unitPrice: number;
  discount: number;
  vatPercent: number; // NBR VAT % (0, 5, 7.5, 10, 15)
  aitPercent: number; // AIT %
  amount: number; // (qty * unitPrice) - discount
  vatAmount: number;
}

export interface SalesInvoice {
  id: string;
  invoiceNo: string; // e.g., INV-2025-001
  challanNo?: string; // Mushak 6.3 Challan No
  date: string;
  dueDate: string;
  customerId: string;
  customerName: string;
  customerBin?: string;
  customerTin?: string;
  customerAddress: string;
  items: InvoiceItem[];
  subTotal: number;
  totalDiscount: number;
  totalVat: number;
  totalAit: number;
  grandTotal: number;
  initialPaidAmount?: number; // Immediate payment captured directly on the invoice
  paidAmount: number;
  dueAmount: number;
  status: 'paid' | 'partial' | 'unpaid';
  paymentMethod?: string;
  notes?: string;
  financialYearId: string;
  isRecorded?: boolean; // When true, hits accounting ledger & financial reports
  recordedAt?: string;  // Date/Time when recorded into accounts
  currency?: string;          // Currency code: 'BDT' | 'USD' | 'EUR' | 'GBP' | 'CNY' | 'INR' | 'AED' | 'SAR'
  currencySymbol?: string;    // '৳', '$', '€', '£', '¥', '₹', 'AED', 'SAR'
  exchangeRate?: number;      // Conversion rate to BDT (e.g. 1 USD = 122.50 BDT)
  foreignSubTotal?: number;   // Subtotal in invoice foreign currency
  foreignGrandTotal?: number; // Grand total in invoice foreign currency
  selectedBankAccountId?: string;
  selectedBankAccount?: CompanyBankAccount;
}

export interface PurchaseInvoice {
  id: string;
  billNo: string;
  vendorInvoiceNo?: string;
  challanNo?: string;
  date: string;
  dueDate: string;
  vendorId: string;
  vendorName: string;
  vendorBin?: string;
  vendorTin?: string;
  vendorAddress: string;
  items: InvoiceItem[];
  subTotal: number;
  totalDiscount: number;
  totalVat: number;
  totalAit: number;
  grandTotal: number;
  initialPaidAmount?: number; // Immediate payment captured directly on the bill
  paidAmount: number;
  dueAmount: number;
  status: 'paid' | 'partial' | 'unpaid';
  paymentMethod?: string;
  notes?: string;
  financialYearId: string;
  isRecorded?: boolean; // When true, hits accounting ledger & financial reports
  recordedAt?: string;  // Date/Time when recorded into accounts
  currency?: string;          // Currency code: 'BDT' | 'USD' | 'EUR' | 'GBP' | 'CNY' | 'INR' | 'AED' | 'SAR'
  currencySymbol?: string;    // '৳', '$', '€', '£', '¥', '₹', 'AED', 'SAR'
  exchangeRate?: number;      // Conversion rate to BDT
  foreignSubTotal?: number;   // Subtotal in bill foreign currency
  foreignGrandTotal?: number; // Grand total in bill foreign currency
}

export interface BankReconciliationRecord {
  id: string;
  bankAccountId: string;
  statementDate: string;
  statementBalance: number;
  bookBalance: number;
  unpresentedCheques: { voucherNo: string; date: string; partyName: string; amount: number }[];
  unclearedDeposits: { voucherNo: string; date: string; partyName: string; amount: number }[];
  bankChargesNotBooked: number;
  interestCreditedNotBooked: number;
  adjustedBankBalance: number;
  adjustedBookBalance: number;
  isReconciled: boolean;
  notes?: string;
}

export interface BankReconciliationStorageState {
  reconciledEntries: Record<string, boolean>;
  closingBalancesByAccount?: Record<string, number>;
}

export interface PettyCashRecord {
  id: string;
  date: string;
  voucherNo: string;
  type: 'replenish' | 'expense';
  payee: string;
  expenseAccountId: string;
  expenseAccountName: string;
  amount: number;
  description: string;
  approvedBy: string;
  billRef?: string;
}

export type ReceiptType = 'invoice_payment' | 'advance' | 'security_deposit' | 'other_income';

export interface MoneyReceipt {
  id: string;
  mrNo: string; // e.g. "MR-2026-0001"
  date: string; // YYYY-MM-DD
  financialYearId: string;
  
  // Customer / Payer
  customerId?: string;
  customerName: string;
  customerAddress?: string;
  customerPhone?: string;
  customerBin?: string;
  customerTin?: string;

  // Purpose & Invoicing Link
  receiptType: ReceiptType;
  invoiceId?: string;
  invoiceNo?: string;

  // Payment method & Bank/Cash details
  paymentMode: PaymentMode;
  
  // Deposited Account (Cash in Hand or specific Bank Account Head)
  bankAccountId: string; // AccountHead.id
  bankAccountName: string; // e.g. "Dutch-Bangla Bank PLC" or "Cash in Hand"
  bankBranchId?: string;
  
  // Cheque / Transfer / MFS specific fields
  chequeNo?: string;
  chequeDate?: string;
  chequeType?: 'ac_payee' | 'bearer' | 'cash';
  payerBankName?: string; // Drawn on bank
  payerBranchName?: string; // Drawn on branch
  
  transactionId?: string; // EFT / BEFTN / RTGS / NPSB / Trx ID
  mfsSenderNumber?: string; // bKash / Nagad wallet number
  
  // Amounts
  amount: number; // Gross received amount
  discountAllowed?: number; // Cash discount allowed
  taxDeducted?: number; // AIT / TDS deducted by customer
  vatDeducted?: number; // VDS deducted by customer
  netAmount: number; // Net cash/bank received
  amountInWords?: string;
  
  narration: string;
  
  // Link to auto-generated Double-Entry Receipt Voucher (RV)
  linkedVoucherId?: string;
  linkedVoucherNo?: string;
  
  preparedBy: string;
  approvedBy?: string;
  status: 'active' | 'cancelled';
  createdAt: string;
}

