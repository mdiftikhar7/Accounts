import {
  CompanyProfile,
  FinancialYear,
  AccountHead,
  BankBranch,
  Customer,
  Vendor,
  Employee,
  Voucher,
  SalesInvoice,
  PurchaseInvoice,
  PettyCashRecord,
  MoneyReceipt,
  BankReconciliationStorageState
} from '../types';
import {
  initialCompanyProfile,
  initialFinancialYears,
  initialChartOfAccounts,
  initialBankBranches,
  initialCustomers,
  initialVendors,
  initialEmployees,
  initialVouchers,
  initialSalesInvoices,
  initialPurchaseInvoices,
  initialPettyCashRecords,
  initialMoneyReceipts,
  sampleDemoVouchers,
  sampleDemoSalesInvoices,
  sampleDemoPurchaseInvoices,
  sampleDemoPettyCashRecords,
  sampleDemoMoneyReceipts
} from '../data/initialData';

const STORAGE_KEYS = {
  COMPANY: 'fintrix_bd_company_v2',
  FINANCIAL_YEARS: 'fintrix_bd_fy_v2',
  ACCOUNTS: 'fintrix_bd_accounts_v2',
  BANKS: 'fintrix_bd_banks_v2',
  CUSTOMERS: 'fintrix_bd_customers_v2',
  VENDORS: 'fintrix_bd_vendors_v2',
  EMPLOYEES: 'fintrix_bd_employees_v2',
  VOUCHERS: 'fintrix_bd_vouchers_v2',
  SALES_INVOICES: 'fintrix_bd_sales_invoices_v2',
  PURCHASE_INVOICES: 'fintrix_bd_purchase_invoices_v2',
  PETTY_CASH: 'fintrix_bd_petty_cash_v2',
  MONEY_RECEIPTS: 'fintrix_bd_money_receipts_v2',
  BANK_RECONCILIATION: 'fintrix_bd_bank_reconciliation_v2',
};

function getStored<T>(key: string, defaultValue: T): T {
  try {
    const item = localStorage.getItem(key);
    if (!item) return defaultValue;
    return JSON.parse(item) as T;
  } catch (err) {
    console.error(`Error reading ${key} from storage:`, err);
    return defaultValue;
  }
}

function setStored<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Error writing ${key} to storage:`, err);
  }
}

function normalizeCompanyProfile(profile: CompanyProfile): CompanyProfile {
  if (!profile.bankAccounts) return profile;
  return {
    ...profile,
    bankAccounts: profile.bankAccounts.map((b) => ({
      ...b,
      swiftCode: b.swiftCode ? b.swiftCode.trim().toUpperCase() : b.swiftCode,
    })),
  };
}

export const StorageService = {
  getCompanyProfile: (): CompanyProfile =>
    normalizeCompanyProfile(getStored(STORAGE_KEYS.COMPANY, initialCompanyProfile)),
  saveCompanyProfile: (profile: CompanyProfile): void =>
    setStored(STORAGE_KEYS.COMPANY, normalizeCompanyProfile(profile)),

  getFinancialYears: (): FinancialYear[] => getStored(STORAGE_KEYS.FINANCIAL_YEARS, initialFinancialYears),
  saveFinancialYears: (fys: FinancialYear[]): void => setStored(STORAGE_KEYS.FINANCIAL_YEARS, fys),

  getChartOfAccounts: (): AccountHead[] => getStored(STORAGE_KEYS.ACCOUNTS, initialChartOfAccounts),
  saveChartOfAccounts: (accs: AccountHead[]): void => setStored(STORAGE_KEYS.ACCOUNTS, accs),

  getBankBranches: (): BankBranch[] => getStored(STORAGE_KEYS.BANKS, initialBankBranches),
  saveBankBranches: (banks: BankBranch[]): void => setStored(STORAGE_KEYS.BANKS, banks),

  getCustomers: (): Customer[] => getStored(STORAGE_KEYS.CUSTOMERS, initialCustomers),
  saveCustomers: (custs: Customer[]): void => setStored(STORAGE_KEYS.CUSTOMERS, custs),

  getVendors: (): Vendor[] => getStored(STORAGE_KEYS.VENDORS, initialVendors),
  saveVendors: (vends: Vendor[]): void => setStored(STORAGE_KEYS.VENDORS, vends),

  getEmployees: (): Employee[] => getStored(STORAGE_KEYS.EMPLOYEES, initialEmployees),
  saveEmployees: (emps: Employee[]): void => setStored(STORAGE_KEYS.EMPLOYEES, emps),

  getVouchers: (): Voucher[] => getStored(STORAGE_KEYS.VOUCHERS, initialVouchers),
  saveVouchers: (vchs: Voucher[]): void => setStored(STORAGE_KEYS.VOUCHERS, vchs),

  getSalesInvoices: (): SalesInvoice[] => {
    const stored = getStored(STORAGE_KEYS.SALES_INVOICES, initialSalesInvoices);
    return stored.map((inv) =>
      inv.selectedBankAccount?.swiftCode
        ? {
            ...inv,
            selectedBankAccount: {
              ...inv.selectedBankAccount,
              swiftCode: inv.selectedBankAccount.swiftCode.trim().toUpperCase(),
            },
          }
        : inv
    );
  },
  saveSalesInvoices: (invs: SalesInvoice[]): void => setStored(STORAGE_KEYS.SALES_INVOICES, invs),

  getPurchaseInvoices: (): PurchaseInvoice[] => getStored(STORAGE_KEYS.PURCHASE_INVOICES, initialPurchaseInvoices),
  savePurchaseInvoices: (bills: PurchaseInvoice[]): void => setStored(STORAGE_KEYS.PURCHASE_INVOICES, bills),

  getPettyCashRecords: (): PettyCashRecord[] => getStored(STORAGE_KEYS.PETTY_CASH, initialPettyCashRecords),
  savePettyCashRecords: (pcs: PettyCashRecord[]): void => setStored(STORAGE_KEYS.PETTY_CASH, pcs),

  getMoneyReceipts: (): MoneyReceipt[] => {
    const stored = getStored(STORAGE_KEYS.MONEY_RECEIPTS, initialMoneyReceipts);
    const custs = getStored(STORAGE_KEYS.CUSTOMERS, initialCustomers);
    const custMap = new Map(custs.map((c) => [c.id, c]));
    let repaired = false;
    const cleaned = stored.map((mr) => {
      if (
        mr.id === 'mr-1' &&
        mr.customerId === 'cust-1' &&
        mr.customerName === 'Meghna Industrial Complex Ltd.' &&
        custMap.get('cust-1')?.name === 'Rahman Agro & Foods Ltd.'
      ) {
        repaired = true;
        return { ...sampleDemoMoneyReceipts[0] };
      }
      if (
        mr.id === 'mr-2' &&
        mr.customerId === 'cust-2' &&
        mr.customerName === 'Beximco Pharmaceuticals Dist.' &&
        custMap.get('cust-2')?.name === 'Meghna Trade International'
      ) {
        repaired = true;
        return { ...sampleDemoMoneyReceipts[1] };
      }
      return mr;
    });
    if (repaired) {
      setStored(STORAGE_KEYS.MONEY_RECEIPTS, cleaned);
    }
    return cleaned;
  },
  saveMoneyReceipts: (mrs: MoneyReceipt[]): void => setStored(STORAGE_KEYS.MONEY_RECEIPTS, mrs),

  getBankReconciliationState: (): BankReconciliationStorageState =>
    getStored(STORAGE_KEYS.BANK_RECONCILIATION, {
      reconciledEntries: {},
      closingBalancesByAccount: {},
    }),
  saveBankReconciliationState: (state: BankReconciliationStorageState): void =>
    setStored(STORAGE_KEYS.BANK_RECONCILIATION, state),

  // Clear all financial transactions (Vouchers, Sales, Purchases, Petty Cash, Money Receipts)
  clearAllTransactions: (): void => {
    setStored(STORAGE_KEYS.VOUCHERS, []);
    setStored(STORAGE_KEYS.SALES_INVOICES, []);
    setStored(STORAGE_KEYS.PURCHASE_INVOICES, []);
    setStored(STORAGE_KEYS.PETTY_CASH, []);
    setStored(STORAGE_KEYS.MONEY_RECEIPTS, []);
    setStored(STORAGE_KEYS.BANK_RECONCILIATION, {
      reconciledEntries: {},
      closingBalancesByAccount: {},
    });
    // Also remove legacy keys if any
    try {
      localStorage.removeItem('hisab_bd_vouchers_v1');
      localStorage.removeItem('hisab_bd_sales_invoices_v1');
      localStorage.removeItem('hisab_bd_purchase_invoices_v1');
      localStorage.removeItem('hisab_bd_petty_cash_v1');
      localStorage.removeItem('hisab_bd_money_receipts_v1');
    } catch {
      // ignore
    }
  },

  // Clear master directories (Customers, Vendors, Employees, Bank Branches)
  clearMasterData: (): void => {
    setStored(STORAGE_KEYS.CUSTOMERS, []);
    setStored(STORAGE_KEYS.VENDORS, []);
    setStored(STORAGE_KEYS.EMPLOYEES, []);
    setStored(STORAGE_KEYS.BANKS, []);
  },

  // Complete Erase of ALL System Data: transactions, entities, and reset balances
  eraseAllData: (): void => {
    StorageService.clearAllTransactions();
    StorageService.clearMasterData();
    StorageService.clearOpeningBalances();
    try {
      localStorage.clear();
      // Re-initialize clean keys
      setStored(STORAGE_KEYS.VOUCHERS, []);
      setStored(STORAGE_KEYS.SALES_INVOICES, []);
      setStored(STORAGE_KEYS.PURCHASE_INVOICES, []);
      setStored(STORAGE_KEYS.PETTY_CASH, []);
      setStored(STORAGE_KEYS.MONEY_RECEIPTS, []);
      setStored(STORAGE_KEYS.BANK_RECONCILIATION, {
        reconciledEntries: {},
        closingBalancesByAccount: {},
      });
      setStored(STORAGE_KEYS.CUSTOMERS, []);
      setStored(STORAGE_KEYS.VENDORS, []);
      setStored(STORAGE_KEYS.EMPLOYEES, []);
      setStored(STORAGE_KEYS.BANKS, []);
      setStored(STORAGE_KEYS.ACCOUNTS, initialChartOfAccounts.map(a => ({ ...a, openingBalance: 0, currentBalance: 0 })));
      setStored(STORAGE_KEYS.COMPANY, initialCompanyProfile);
      setStored(STORAGE_KEYS.FINANCIAL_YEARS, initialFinancialYears);
    } catch {
      // ignore
    }
  },

  // Reset opening balances on all accounts to 0.00
  clearOpeningBalances: (): AccountHead[] => {
    const currentAccounts = StorageService.getChartOfAccounts();
    const updated = currentAccounts.map(acc => ({
      ...acc,
      openingBalance: 0,
      currentBalance: 0,
    }));
    StorageService.saveChartOfAccounts(updated);
    return updated;
  },

  // Load sample demo transactions for testing
  loadDemoTransactions: (): {
    vouchers: Voucher[];
    salesInvoices: SalesInvoice[];
    purchaseInvoices: PurchaseInvoice[];
    pettyCash: PettyCashRecord[];
    moneyReceipts: MoneyReceipt[];
  } => {
    StorageService.saveVouchers(sampleDemoVouchers);
    StorageService.saveSalesInvoices(sampleDemoSalesInvoices);
    StorageService.savePurchaseInvoices(sampleDemoPurchaseInvoices);
    StorageService.savePettyCashRecords(sampleDemoPettyCashRecords);
    StorageService.saveMoneyReceipts(sampleDemoMoneyReceipts);
    return {
      vouchers: sampleDemoVouchers,
      salesInvoices: sampleDemoSalesInvoices,
      purchaseInvoices: sampleDemoPurchaseInvoices,
      pettyCash: sampleDemoPettyCashRecords,
      moneyReceipts: sampleDemoMoneyReceipts,
    };
  },

  // Export full JSON backup
  exportFullBackup: (): string => {
    const data = {
      system: 'FinTrix BD ERP',
      version: '2.0',
      exportedAt: new Date().toISOString(),
      company: StorageService.getCompanyProfile(),
      financialYears: StorageService.getFinancialYears(),
      accounts: StorageService.getChartOfAccounts(),
      banks: StorageService.getBankBranches(),
      customers: StorageService.getCustomers(),
      vendors: StorageService.getVendors(),
      employees: StorageService.getEmployees(),
      vouchers: StorageService.getVouchers(),
      salesInvoices: StorageService.getSalesInvoices(),
      purchaseInvoices: StorageService.getPurchaseInvoices(),
      pettyCash: StorageService.getPettyCashRecords(),
      moneyReceipts: StorageService.getMoneyReceipts(),
      bankReconciliation: StorageService.getBankReconciliationState(),
    };
    return JSON.stringify(data, null, 2);
  },

  // Import JSON backup
  importBackup: (jsonString: string): boolean => {
    try {
      const data = JSON.parse(jsonString);
      if (data.company) StorageService.saveCompanyProfile(data.company);
      if (data.financialYears) StorageService.saveFinancialYears(data.financialYears);
      if (data.accounts) StorageService.saveChartOfAccounts(data.accounts);
      if (data.banks) StorageService.saveBankBranches(data.banks);
      if (data.customers) StorageService.saveCustomers(data.customers);
      if (data.vendors) StorageService.saveVendors(data.vendors);
      if (data.employees) StorageService.saveEmployees(data.employees);
      if (data.vouchers) StorageService.saveVouchers(data.vouchers);
      if (data.salesInvoices) StorageService.saveSalesInvoices(data.salesInvoices);
      if (data.purchaseInvoices) StorageService.savePurchaseInvoices(data.purchaseInvoices);
      if (data.pettyCash) StorageService.savePettyCashRecords(data.pettyCash);
      if (data.moneyReceipts) StorageService.saveMoneyReceipts(data.moneyReceipts);
      if (data.bankReconciliation) StorageService.saveBankReconciliationState(data.bankReconciliation);
      return true;
    } catch (e) {
      console.error('Failed to import backup:', e);
      return false;
    }
  },

  // Factory reset everything
  resetToDefault: (): void => {
    Object.values(STORAGE_KEYS).forEach((k) => {
      try {
        localStorage.removeItem(k);
      } catch {
        // ignore
      }
    });
  }
};
