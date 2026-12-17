import React, { useState, useEffect, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { Sidebar, NavTab } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { AccountSetup } from './components/AccountSetup';
import { FinancialYearSetup } from './components/FinancialYearSetup';
import { ChartOfAccounts } from './components/ChartOfAccounts';
import { VoucherManager } from './components/VoucherManager';
import { VoucherPrintModal } from './components/VoucherPrintModal';
import { Invoicing } from './components/Invoicing';
import { InvoicePrintModal } from './components/InvoicePrintModal';
import { MoneyReceiptManager } from './components/MoneyReceiptManager';
import { MoneyReceiptPrintModal } from './components/MoneyReceiptPrintModal';
import { MasterLists } from './components/MasterLists';
import { LedgerReport } from './components/reports/LedgerReport';
import { SubLedgerReport } from './components/reports/SubLedgerReport';
import { TrialBalance } from './components/reports/TrialBalance';
import { ProfitAndLoss } from './components/reports/ProfitAndLoss';
import { BalanceSheet } from './components/reports/BalanceSheet';
import { BankReconciliation } from './components/reports/BankReconciliation';
import { PettyCashStatement } from './components/reports/PettyCashStatement';
import { ReceivableSummary } from './components/reports/ReceivableSummary';
import { PayableSummary } from './components/reports/PayableSummary';
import { CustomReportGenerator } from './components/reports/CustomReportGenerator';
import { LoginScreen } from './components/LoginScreen';
import { UserAccessControl } from './components/UserAccessControl';
import { FinTrixLogo } from './components/FinTrixLogo';
import { useAuth } from './contexts/AuthContext';
import { type PermissionKey } from './rbac/permissions';
import { StorageService } from './utils/storage';
import {
  authApi,
  workspaceApi,
  type WorkspaceDatasetKey,
  type WorkspaceDatasets,
} from './utils/apiClient';
import { syncAllTransactionsToJournals, reconcileInvoicePayments } from './utils/autoJournalEngine';
import { rollForwardRetainedEarningsToFY, getUnpollutedRetainedEarningsOpening } from './utils/accountingEngine';
import {
  initialCompanyProfile,
  initialFinancialYears,
  initialChartOfAccounts,
} from './data/initialData';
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
} from './types';
import { AlertCircle, Loader2, Menu, RefreshCw, X } from 'lucide-react';

const TAB_REQUIRED_PERMISSIONS: Record<NavTab, PermissionKey[]> = {
  dashboard: ['dashboard.view'],
  account_setup: ['company.manage'],
  fy_setup: ['fy.manage'],
  coa: ['coa.view', 'coa.manage'],
  user_access: ['rbac.manage'],
  vouchers: ['vouchers.view', 'vouchers.create'],
  sales_invoice: ['invoicing.view', 'invoicing.create'],
  purchase_invoice: ['invoicing.view', 'invoicing.create'],
  money_receipt: ['money_receipt.view', 'money_receipt.create'],
  bank_list: ['masters.view', 'masters.manage'],
  customer_list: ['masters.view', 'masters.manage'],
  vendor_list: ['masters.view', 'masters.manage'],
  employee_list: ['masters.view', 'masters.manage'],
  ledger_report: ['reports.ledger'],
  sub_ledger_report: ['reports.ledger'],
  trial_balance: ['reports.statements'],
  pnl: ['reports.statements'],
  balance_sheet: ['reports.statements'],
  bank_reconciliation: ['reports.reconciliation'],
  petty_cash: ['reports.reconciliation'],
  receivable_summary: ['reports.ar_ap'],
  payable_summary: ['reports.ar_ap'],
  custom_report: ['reports.custom'],
};

export default function App() {
  const {
    user,
    loading: authLoading,
    signingIn,
    needsInitialSetup,
    authError,
    signInWithGoogle,
    signInWithCredentials,
    bootstrapInitialAdmin,
    requestPasswordReset,
    signOutUser,
    getIdToken,
    refreshUserProfile,
    clearAuthError,
    hasPermission,
    hasAnyPermission,
  } = useAuth();

  // State initialized from local cache and hydrated per authenticated user from Cloud SQL
  const [company, setCompany] = useState<CompanyProfile>(() => StorageService.getCompanyProfile());
  const [financialYears, setFinancialYears] = useState<FinancialYear[]>(() => StorageService.getFinancialYears());
  const [accounts, setAccounts] = useState<AccountHead[]>(() => StorageService.getChartOfAccounts());
  const [bankBranches, setBankBranches] = useState<BankBranch[]>(() => StorageService.getBankBranches());
  const [customers, setCustomers] = useState<Customer[]>(() => StorageService.getCustomers());
  const [vendors, setVendors] = useState<Vendor[]>(() => StorageService.getVendors());
  const [employees, setEmployees] = useState<Employee[]>(() => StorageService.getEmployees());
  const [vouchers, setVouchers] = useState<Voucher[]>(() => StorageService.getVouchers());
  const [salesInvoices, setSalesInvoices] = useState<SalesInvoice[]>(() => StorageService.getSalesInvoices());
  const [purchaseInvoices, setPurchaseInvoices] = useState<PurchaseInvoice[]>(() => StorageService.getPurchaseInvoices());
  const [pettyCashRecords, setPettyCashRecords] = useState<PettyCashRecord[]>(() => StorageService.getPettyCashRecords());
  const [moneyReceipts, setMoneyReceipts] = useState<MoneyReceipt[]>(() => StorageService.getMoneyReceipts());
  const [bankReconciliation, setBankReconciliation] = useState<BankReconciliationStorageState>(() =>
    StorageService.getBankReconciliationState()
  );

  // Cloud workspace sync status
  const [workspaceStatus, setWorkspaceStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [workspaceLoadError, setWorkspaceLoadError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // UI state
  const [currentTab, setCurrentTab] = useState<NavTab>('dashboard');
  const [isOpenMobile, setIsOpenMobile] = useState(false);
  const [viewingVoucher, setViewingVoucher] = useState<Voucher | null>(null);
  const [viewingSalesInvoice, setViewingSalesInvoice] = useState<SalesInvoice | null>(null);
  const [viewingPurchaseInvoice, setViewingPurchaseInvoice] = useState<PurchaseInvoice | null>(null);
  const [viewingMoneyReceipt, setViewingMoneyReceipt] = useState<MoneyReceipt | null>(null);
  const [autoOpenNewVoucher, setAutoOpenNewVoucher] = useState(false);
  const [autoOpenNewInvoice, setAutoOpenNewInvoice] = useState(false);

  // Active Financial Year
  const activeFY = financialYears.find((f) => f.isCurrent) || financialYears[0];

  const navigateToTab = useCallback(
    (tab: NavTab) => {
      if (!hasAnyPermission(TAB_REQUIRED_PERMISSIONS[tab])) {
        setSyncError('You do not have permission to access that module.');
        return;
      }
      setCurrentTab(tab);
    },
    [hasAnyPermission]
  );

  useEffect(() => {
    if (!user) return;
    if (!hasAnyPermission(TAB_REQUIRED_PERMISSIONS[currentTab])) {
      const firstPermitted = (Object.keys(TAB_REQUIRED_PERMISSIONS) as NavTab[]).find((tab) =>
        hasAnyPermission(TAB_REQUIRED_PERMISSIONS[tab])
      );
      if (firstPermitted && firstPermitted !== currentTab) {
        setCurrentTab(firstPermitted);
      }
    }
  }, [user, currentTab, hasAnyPermission]);

  const handleChangeOwnPassword = useCallback(
    async (payload: { currentPassword?: string; newPassword: string; username?: string }) => {
      const token = await getIdToken();
      if (!token) {
        throw new Error('Authentication session expired. Please sign in again.');
      }
      await authApi.changeOwnPassword(token, payload);
      await refreshUserProfile();
    },
    [getIdToken, refreshUserProfile]
  );

  const runAuthenticatedSync = useCallback(
    async (task: (token: string) => Promise<unknown>) => {
      if (!user) return;
      try {
        const token = await getIdToken();
        if (!token) return;
        await task(token);
        setSyncError(null);
      } catch (err) {
        console.error('Workspace cloud sync failed:', err);
        setSyncError('Changes saved locally, but cloud sync could not complete. Please verify your connection.');
      }
    },
    [user, getIdToken]
  );

  const persistCompany = useCallback(
    (nextCompany: CompanyProfile) => {
      void runAuthenticatedSync((token) => workspaceApi.saveCompany(token, nextCompany));
    },
    [runAuthenticatedSync]
  );

  const persistDatasets = useCallback(
    (updates: Array<{ key: WorkspaceDatasetKey; payload: WorkspaceDatasets[WorkspaceDatasetKey] }>) => {
      void runAuthenticatedSync(async (token) => {
        await Promise.all(
          updates.map((u) => workspaceApi.saveDataset(token, u.key, u.payload))
        );
      });
    },
    [runAuthenticatedSync]
  );

  const persistFullSnapshot = useCallback(
    (payload: { company?: CompanyProfile; datasets: WorkspaceDatasets }) => {
      void runAuthenticatedSync((token) => workspaceApi.bootstrapWorkspace(token, payload));
    },
    [runAuthenticatedSync]
  );

  const hydrateWorkspace = useCallback(async () => {
    if (!user) {
      setWorkspaceStatus('idle');
      setWorkspaceLoadError(null);
      setSyncError(null);
      return;
    }

    setWorkspaceStatus('loading');
    setWorkspaceLoadError(null);
    setSyncError(null);

    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error('Authentication session unavailable.');
      }

      const remote = await workspaceApi.fetchWorkspace(token);

      const rawCompany = remote.isInitialized
        ? remote.company ?? initialCompanyProfile
        : StorageService.getCompanyProfile();
      const rawFYs = remote.isInitialized
        ? remote.datasets.financialYears ?? initialFinancialYears
        : StorageService.getFinancialYears();
      const rawAccounts = remote.isInitialized
        ? remote.datasets.accounts ?? initialChartOfAccounts
        : StorageService.getChartOfAccounts();
      const rawBanks = remote.isInitialized
        ? remote.datasets.bankBranches ?? []
        : StorageService.getBankBranches();
      const rawCustomers = remote.isInitialized
        ? remote.datasets.customers ?? []
        : StorageService.getCustomers();
      const rawVendors = remote.isInitialized
        ? remote.datasets.vendors ?? []
        : StorageService.getVendors();
      const rawEmployees = remote.isInitialized
        ? remote.datasets.employees ?? []
        : StorageService.getEmployees();
      const rawVouchers = remote.isInitialized
        ? remote.datasets.vouchers ?? []
        : StorageService.getVouchers();
      const rawSales = remote.isInitialized
        ? remote.datasets.salesInvoices ?? []
        : StorageService.getSalesInvoices();
      const rawPurchases = remote.isInitialized
        ? remote.datasets.purchaseInvoices ?? []
        : StorageService.getPurchaseInvoices();
      const rawPettyCash = remote.isInitialized
        ? remote.datasets.pettyCashRecords ?? []
        : StorageService.getPettyCashRecords();
      const rawReceipts = remote.isInitialized
        ? remote.datasets.moneyReceipts ?? []
        : StorageService.getMoneyReceipts();
      const rawBankRec: BankReconciliationStorageState = remote.isInitialized
        ? remote.datasets.bankReconciliation ?? {
            reconciledEntries: {},
            closingBalancesByAccount: {},
          }
        : StorageService.getBankReconciliationState();

      const hydratedActiveFY = rawFYs.find((f) => f.isCurrent) || rawFYs[0];
      const reconciled = reconcileInvoicePayments({
        salesInvoices: rawSales,
        purchaseInvoices: rawPurchases,
        moneyReceipts: rawReceipts,
        vouchers: rawVouchers,
        customers: rawCustomers,
        vendors: rawVendors,
      });
      const syncedVouchers = syncAllTransactionsToJournals(
        rawVouchers,
        reconciled.salesInvoices,
        reconciled.purchaseInvoices,
        rawReceipts,
        rawAccounts,
        hydratedActiveFY,
        rawBanks
      );
      const baseReCredit = getUnpollutedRetainedEarningsOpening(rawAccounts, rawFYs);
      const cleanedAccounts = rawAccounts.map((acc) => {
        if (acc.code === '3200' || acc.name.toLowerCase().includes('retained earnings')) {
          const nextBal = Math.abs(baseReCredit);
          const nextType: 'credit' | 'debit' = baseReCredit >= 0 ? 'credit' : 'debit';
          if (acc.openingBalance !== nextBal || acc.openingType !== nextType) {
            return { ...acc, openingBalance: nextBal, openingType: nextType };
          }
        }
        return acc;
      });

      setCompany(rawCompany);
      setFinancialYears(rawFYs);
      setAccounts(cleanedAccounts);
      setBankBranches(rawBanks);
      setCustomers(rawCustomers);
      setVendors(rawVendors);
      setEmployees(rawEmployees);
      setVouchers(syncedVouchers);
      setSalesInvoices(reconciled.salesInvoices);
      setPurchaseInvoices(reconciled.purchaseInvoices);
      setPettyCashRecords(rawPettyCash);
      setMoneyReceipts(rawReceipts);
      setBankReconciliation(rawBankRec);

      StorageService.saveCompanyProfile(rawCompany);
      StorageService.saveFinancialYears(rawFYs);
      StorageService.saveChartOfAccounts(cleanedAccounts);
      StorageService.saveBankBranches(rawBanks);
      StorageService.saveCustomers(rawCustomers);
      StorageService.saveVendors(rawVendors);
      StorageService.saveEmployees(rawEmployees);
      StorageService.saveVouchers(syncedVouchers);
      StorageService.saveSalesInvoices(reconciled.salesInvoices);
      StorageService.savePurchaseInvoices(reconciled.purchaseInvoices);
      StorageService.savePettyCashRecords(rawPettyCash);
      StorageService.saveMoneyReceipts(rawReceipts);
      StorageService.saveBankReconciliationState(rawBankRec);

      if (!remote.isInitialized) {
        await workspaceApi.bootstrapWorkspace(token, {
          company: rawCompany,
          datasets: {
            financialYears: rawFYs,
            accounts: cleanedAccounts,
            bankBranches: rawBanks,
            customers: rawCustomers,
            vendors: rawVendors,
            employees: rawEmployees,
            vouchers: syncedVouchers,
            salesInvoices: reconciled.salesInvoices,
            purchaseInvoices: reconciled.purchaseInvoices,
            pettyCashRecords: rawPettyCash,
            moneyReceipts: rawReceipts,
            bankReconciliation: rawBankRec,
          },
        });
      }

      setWorkspaceStatus('ready');
    } catch (err) {
      console.error('Failed to hydrate workspace:', err);
      setWorkspaceLoadError(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to load your accounting workspace.'
      );
      setWorkspaceStatus('error');
    }
  }, [user, getIdToken]);

  useEffect(() => {
    void hydrateWorkspace();
  }, [hydrateWorkspace]);

  const handleSelectFY = (id: string) => {
    if (!hasAnyPermission(['fy.manage', 'company.manage'])) {
      setSyncError('Read-only access: Financial year switching requires Financial Year Manage permission.');
      return;
    }
    const { updatedFYs, updatedAccounts } = rollForwardRetainedEarningsToFY(
      id,
      financialYears,
      accounts,
      vouchers
    );
    setFinancialYears(updatedFYs);
    StorageService.saveFinancialYears(updatedFYs);
    setAccounts(updatedAccounts);
    StorageService.saveChartOfAccounts(updatedAccounts);
    persistDatasets([
      { key: 'financialYears', payload: updatedFYs },
      { key: 'accounts', payload: updatedAccounts },
    ]);
  };

  // State persistence handlers
  const handleSaveCompany = (updated: CompanyProfile) => {
    if (!hasPermission('company.manage')) {
      setSyncError('Read-only access: Company settings require Company Manage permission.');
      return;
    }
    setCompany(updated);
    StorageService.saveCompanyProfile(updated);
    persistCompany(updated);
  };

  const handleSaveFYs = (updated: FinancialYear[]) => {
    if (!hasAnyPermission(['fy.manage', 'company.manage'])) {
      setSyncError('Read-only access: Updating financial years requires Financial Year Manage permission.');
      return;
    }
    const prevCurrentFY = financialYears.find((f) => f.isCurrent);
    const currentFY = updated.find((f) => f.isCurrent);
    if (currentFY) {
      const activeChanged = prevCurrentFY?.id !== currentFY.id;
      const needsAutoRollForward =
        activeChanged || typeof currentFY.retainedEarningsForwarded !== 'number';

      if (needsAutoRollForward) {
        const { updatedFYs, updatedAccounts } = rollForwardRetainedEarningsToFY(
          currentFY.id,
          updated,
          accounts,
          vouchers
        );
        setFinancialYears(updatedFYs);
        StorageService.saveFinancialYears(updatedFYs);
        setAccounts(updatedAccounts);
        StorageService.saveChartOfAccounts(updatedAccounts);
        persistDatasets([
          { key: 'financialYears', payload: updatedFYs },
          { key: 'accounts', payload: updatedAccounts },
        ]);
      } else {
        // Keep forwarded Retained Earnings exclusively on FinancialYear & Balance Sheet
        // (clean any prior pollution from account 3200 so Trial Balance does not include it)
        const baseReCredit = getUnpollutedRetainedEarningsOpening(accounts, updated);
        const updatedAccounts = accounts.map((acc) => {
          if (acc.code === '3200' || acc.name.toLowerCase().includes('retained earnings')) {
            return {
              ...acc,
              openingBalance: Math.abs(baseReCredit),
              openingType: (baseReCredit >= 0 ? 'credit' : 'debit') as 'credit' | 'debit',
            };
          }
          return acc;
        });
        setFinancialYears(updated);
        StorageService.saveFinancialYears(updated);
        setAccounts(updatedAccounts);
        StorageService.saveChartOfAccounts(updatedAccounts);
        persistDatasets([
          { key: 'financialYears', payload: updated },
          { key: 'accounts', payload: updatedAccounts },
        ]);
      }
    } else {
      setFinancialYears(updated);
      StorageService.saveFinancialYears(updated);
      persistDatasets([{ key: 'financialYears', payload: updated }]);
    }
  };

  const handleSaveAccounts = (updated: AccountHead[]) => {
    if (!hasAnyPermission(['coa.manage', 'company.manage'])) {
      setSyncError('Read-only access: Editing Chart of Accounts requires COA Manage permission.');
      return;
    }
    setAccounts(updated);
    StorageService.saveChartOfAccounts(updated);
    persistDatasets([{ key: 'accounts', payload: updated }]);
  };

  const handleSaveBanks = (updated: BankBranch[]) => {
    if (!hasAnyPermission(['masters.manage', 'company.manage'])) {
      setSyncError('Read-only access: Updating bank records requires Master Data Manage permission.');
      return;
    }
    setBankBranches(updated);
    StorageService.saveBankBranches(updated);
    persistDatasets([{ key: 'bankBranches', payload: updated }]);
  };

  const handleSaveCustomers = (updated: Customer[]) => {
    if (!hasAnyPermission(['masters.manage', 'company.manage'])) {
      setSyncError('Read-only access: Updating customers requires Master Data Manage permission.');
      return;
    }
    setCustomers(updated);
    StorageService.saveCustomers(updated);
    const reconciled = reconcileInvoicePayments({
      salesInvoices,
      purchaseInvoices,
      moneyReceipts,
      vouchers,
      customers: updated,
      vendors,
    });
    setSalesInvoices(reconciled.salesInvoices);
    StorageService.saveSalesInvoices(reconciled.salesInvoices);
    persistDatasets([
      { key: 'customers', payload: updated },
      { key: 'salesInvoices', payload: reconciled.salesInvoices },
    ]);
  };

  const handleSaveVendors = (updated: Vendor[]) => {
    if (!hasAnyPermission(['masters.manage', 'company.manage'])) {
      setSyncError('Read-only access: Updating vendors requires Master Data Manage permission.');
      return;
    }
    setVendors(updated);
    StorageService.saveVendors(updated);
    const reconciled = reconcileInvoicePayments({
      salesInvoices,
      purchaseInvoices,
      moneyReceipts,
      vouchers,
      customers,
      vendors: updated,
    });
    setPurchaseInvoices(reconciled.purchaseInvoices);
    StorageService.savePurchaseInvoices(reconciled.purchaseInvoices);
    persistDatasets([
      { key: 'vendors', payload: updated },
      { key: 'purchaseInvoices', payload: reconciled.purchaseInvoices },
    ]);
  };

  const handleSaveEmployees = (updated: Employee[]) => {
    if (!hasAnyPermission(['masters.manage', 'company.manage'])) {
      setSyncError('Read-only access: Updating employees requires Master Data Manage permission.');
      return;
    }
    setEmployees(updated);
    StorageService.saveEmployees(updated);
    persistDatasets([{ key: 'employees', payload: updated }]);
  };

  const handleSaveVouchers = (updated: Voucher[]) => {
    if (!hasAnyPermission(['vouchers.create', 'invoicing.create', 'money_receipt.create', 'reports.reconciliation', 'company.manage'])) {
      setSyncError('Read-only access: Saving vouchers requires Voucher Create/Edit permission.');
      return;
    }
    const reconciled = reconcileInvoicePayments({
      salesInvoices,
      purchaseInvoices,
      moneyReceipts,
      vouchers: updated,
      customers,
      vendors,
    });
    setVouchers(updated);
    StorageService.saveVouchers(updated);
    setSalesInvoices(reconciled.salesInvoices);
    StorageService.saveSalesInvoices(reconciled.salesInvoices);
    setPurchaseInvoices(reconciled.purchaseInvoices);
    StorageService.savePurchaseInvoices(reconciled.purchaseInvoices);
    persistDatasets([
      { key: 'vouchers', payload: updated },
      { key: 'salesInvoices', payload: reconciled.salesInvoices },
      { key: 'purchaseInvoices', payload: reconciled.purchaseInvoices },
    ]);
  };

  const handleSaveSalesInvoices = (updated: SalesInvoice[]) => {
    if (!hasAnyPermission(['invoicing.create', 'money_receipt.create', 'vouchers.create', 'company.manage'])) {
      setSyncError('Read-only access: Saving sales invoices requires Invoicing Create/Edit permission.');
      return;
    }
    const reconciled = reconcileInvoicePayments({
      salesInvoices: updated,
      purchaseInvoices,
      moneyReceipts,
      vouchers,
      customers,
      vendors,
    });
    setSalesInvoices(reconciled.salesInvoices);
    StorageService.saveSalesInvoices(reconciled.salesInvoices);

    const synced = syncAllTransactionsToJournals(
      vouchers,
      reconciled.salesInvoices,
      reconciled.purchaseInvoices,
      moneyReceipts,
      accounts,
      activeFY,
      bankBranches
    );
    setVouchers(synced);
    StorageService.saveVouchers(synced);
    persistDatasets([
      { key: 'salesInvoices', payload: reconciled.salesInvoices },
      { key: 'vouchers', payload: synced },
    ]);
  };

  const handleUpdateSalesInvoiceBank = (invoiceId: string, bankAccountId: string) => {
    if (!hasAnyPermission(['invoicing.create', 'company.manage'])) {
      setSyncError('Read-only access: Updating invoice bank details requires Invoicing Create/Edit permission.');
      return;
    }
    const bankObj = bankAccountId
      ? (company.bankAccounts || []).find((b) => b.id === bankAccountId)
      : undefined;
    const nextInvoices = salesInvoices.map((inv) => {
      if (inv.id !== invoiceId) return inv;
      const updatedInv: SalesInvoice = {
        ...inv,
        selectedBankAccountId: bankAccountId,
        selectedBankAccount: bankObj
          ? { ...bankObj }
          : bankAccountId && inv.selectedBankAccount?.id === bankAccountId
            ? inv.selectedBankAccount
            : undefined,
      };
      return updatedInv;
    });
    setSalesInvoices(nextInvoices);
    StorageService.saveSalesInvoices(nextInvoices);
    setViewingSalesInvoice((prev) => {
      if (!prev || prev.id !== invoiceId) return prev;
      return nextInvoices.find((inv) => inv.id === invoiceId) || prev;
    });
    persistDatasets([{ key: 'salesInvoices', payload: nextInvoices }]);
  };

  const handleSavePurchaseInvoices = (updated: PurchaseInvoice[]) => {
    if (!hasAnyPermission(['invoicing.create', 'vouchers.create', 'company.manage'])) {
      setSyncError('Read-only access: Saving purchase bills requires Invoicing Create/Edit permission.');
      return;
    }
    const reconciled = reconcileInvoicePayments({
      salesInvoices,
      purchaseInvoices: updated,
      moneyReceipts,
      vouchers,
      customers,
      vendors,
    });
    setPurchaseInvoices(reconciled.purchaseInvoices);
    StorageService.savePurchaseInvoices(reconciled.purchaseInvoices);

    const synced = syncAllTransactionsToJournals(
      vouchers,
      reconciled.salesInvoices,
      reconciled.purchaseInvoices,
      moneyReceipts,
      accounts,
      activeFY,
      bankBranches
    );
    setVouchers(synced);
    StorageService.saveVouchers(synced);
    persistDatasets([
      { key: 'purchaseInvoices', payload: reconciled.purchaseInvoices },
      { key: 'vouchers', payload: synced },
    ]);
  };

  const handleSavePettyCash = (updated: PettyCashRecord[]) => {
    if (!hasAnyPermission(['reports.reconciliation', 'vouchers.create', 'company.manage'])) {
      setSyncError('Read-only access: Updating petty cash requires Reconciliation or Voucher permission.');
      return;
    }
    setPettyCashRecords(updated);
    StorageService.savePettyCashRecords(updated);
    persistDatasets([{ key: 'pettyCashRecords', payload: updated }]);
  };

  const handleSaveMoneyReceipts = (updated: MoneyReceipt[]) => {
    if (!hasAnyPermission(['money_receipt.create', 'company.manage'])) {
      setSyncError('Read-only access: Saving money receipts requires Money Receipt Create/Edit permission.');
      return;
    }
    const reconciled = reconcileInvoicePayments({
      salesInvoices,
      purchaseInvoices,
      moneyReceipts: updated,
      vouchers,
      customers,
      vendors,
    });
    setMoneyReceipts(updated);
    StorageService.saveMoneyReceipts(updated);
    setSalesInvoices(reconciled.salesInvoices);
    StorageService.saveSalesInvoices(reconciled.salesInvoices);

    const synced = syncAllTransactionsToJournals(
      vouchers,
      reconciled.salesInvoices,
      reconciled.purchaseInvoices,
      updated,
      accounts,
      activeFY,
      bankBranches
    );
    setVouchers(synced);
    StorageService.saveVouchers(synced);
    persistDatasets([
      { key: 'moneyReceipts', payload: updated },
      { key: 'salesInvoices', payload: reconciled.salesInvoices },
      { key: 'vouchers', payload: synced },
    ]);
  };

  const handleSaveBankReconciliationState = (nextState: BankReconciliationStorageState) => {
    if (!hasAnyPermission(['reports.reconciliation', 'company.manage'])) {
      setSyncError('Read-only access: Saving reconciliation changes requires Reconciliation permission.');
      return;
    }
    setBankReconciliation(nextState);
    StorageService.saveBankReconciliationState(nextState);
    persistDatasets([{ key: 'bankReconciliation', payload: nextState }]);
  };

  // Export / Import / Reset demo
  const handleExportBackup = () => {
    const jsonStr = StorageService.exportFullBackup();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `FinTrix_Backup_${company.companyName.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImportBackup = (jsonString: string) => {
    if (!hasPermission('company.manage')) {
      setSyncError('Read-only access: Restoring backups requires Company Manage permission.');
      return;
    }
    const success = StorageService.importBackup(jsonString);
    if (success) {
      const impCompany = StorageService.getCompanyProfile();
      const impFYs = StorageService.getFinancialYears();
      const impAccounts = StorageService.getChartOfAccounts();
      const impBanks = StorageService.getBankBranches();
      const impCust = StorageService.getCustomers();
      const impVend = StorageService.getVendors();
      const impEmployees = StorageService.getEmployees();
      const impVouchers = StorageService.getVouchers();
      const impSales = StorageService.getSalesInvoices();
      const impPurchases = StorageService.getPurchaseInvoices();
      const impPetty = StorageService.getPettyCashRecords();
      const impReceipts = StorageService.getMoneyReceipts();
      const impBankRec = StorageService.getBankReconciliationState();

      const reconciled = reconcileInvoicePayments({
        salesInvoices: impSales,
        purchaseInvoices: impPurchases,
        moneyReceipts: impReceipts,
        vouchers: impVouchers,
        customers: impCust,
        vendors: impVend,
      });

      setCompany(impCompany);
      setFinancialYears(impFYs);
      setAccounts(impAccounts);
      setBankBranches(impBanks);
      setCustomers(impCust);
      setVendors(impVend);
      setEmployees(impEmployees);
      setVouchers(impVouchers);
      setSalesInvoices(reconciled.salesInvoices);
      StorageService.saveSalesInvoices(reconciled.salesInvoices);
      setPurchaseInvoices(reconciled.purchaseInvoices);
      StorageService.savePurchaseInvoices(reconciled.purchaseInvoices);
      setPettyCashRecords(impPetty);
      setMoneyReceipts(impReceipts);
      setBankReconciliation(impBankRec);

      persistFullSnapshot({
        company: impCompany,
        datasets: {
          financialYears: impFYs,
          accounts: impAccounts,
          bankBranches: impBanks,
          customers: impCust,
          vendors: impVend,
          employees: impEmployees,
          vouchers: impVouchers,
          salesInvoices: reconciled.salesInvoices,
          purchaseInvoices: reconciled.purchaseInvoices,
          pettyCashRecords: impPetty,
          moneyReceipts: impReceipts,
          bankReconciliation: impBankRec,
        },
      });
    }
  };

  const handleClearTransactions = () => {
    if (!hasPermission('company.manage')) {
      setSyncError('Read-only access: Clearing transactions requires Company Manage permission.');
      return;
    }
    StorageService.clearAllTransactions();
    const emptyBankRec: BankReconciliationStorageState = {
      reconciledEntries: {},
      closingBalancesByAccount: {},
    };
    setVouchers([]);
    setSalesInvoices([]);
    setPurchaseInvoices([]);
    setPettyCashRecords([]);
    setMoneyReceipts([]);
    setBankReconciliation(emptyBankRec);
    persistDatasets([
      { key: 'vouchers', payload: [] },
      { key: 'salesInvoices', payload: [] },
      { key: 'purchaseInvoices', payload: [] },
      { key: 'pettyCashRecords', payload: [] },
      { key: 'moneyReceipts', payload: [] },
      { key: 'bankReconciliation', payload: emptyBankRec },
    ]);
  };

  const handleEraseAllData = () => {
    if (!hasPermission('company.manage')) {
      setSyncError('Read-only access: Erasing company data requires Company Manage permission.');
      return;
    }
    StorageService.eraseAllData();
    const emptyBankRec: BankReconciliationStorageState = {
      reconciledEntries: {},
      closingBalancesByAccount: {},
    };
    setVouchers([]);
    setSalesInvoices([]);
    setPurchaseInvoices([]);
    setPettyCashRecords([]);
    setMoneyReceipts([]);
    setBankReconciliation(emptyBankRec);
    setCustomers([]);
    setVendors([]);
    setEmployees([]);
    setBankBranches([]);
    const resetAccounts = StorageService.clearOpeningBalances();
    setAccounts(resetAccounts);
    setCompany(initialCompanyProfile);
    setFinancialYears(initialFinancialYears);

    persistFullSnapshot({
      company: initialCompanyProfile,
      datasets: {
        financialYears: initialFinancialYears,
        accounts: resetAccounts,
        bankBranches: [],
        customers: [],
        vendors: [],
        employees: [],
        vouchers: [],
        salesInvoices: [],
        purchaseInvoices: [],
        pettyCashRecords: [],
        moneyReceipts: [],
        bankReconciliation: emptyBankRec,
      },
    });
  };

  const handleClearOpeningBalances = () => {
    if (!hasPermission('company.manage')) {
      setSyncError('Read-only access: Clearing opening balances requires Company Manage permission.');
      return;
    }
    const updated = StorageService.clearOpeningBalances();
    setAccounts(updated);
    persistDatasets([{ key: 'accounts', payload: updated }]);
  };

  const handleLoadDemoData = () => {
    if (!hasPermission('company.manage')) {
      setSyncError('Read-only access: Loading demo data requires Company Manage permission.');
      return;
    }
    const demo = StorageService.loadDemoTransactions();
    const demoFY = financialYears.find((f) => f.id === 'fy-2025-2026') || activeFY;
    let nextFYs = financialYears;
    let nextAccounts = accounts;
    if (demoFY && demoFY.id !== activeFY?.id) {
      const rolled = rollForwardRetainedEarningsToFY(
        demoFY.id,
        financialYears,
        accounts,
        demo.vouchers
      );
      nextFYs = rolled.updatedFYs;
      nextAccounts = rolled.updatedAccounts;
      setFinancialYears(nextFYs);
      StorageService.saveFinancialYears(nextFYs);
      setAccounts(nextAccounts);
      StorageService.saveChartOfAccounts(nextAccounts);
    }
    const reconciled = reconcileInvoicePayments({
      salesInvoices: demo.salesInvoices,
      purchaseInvoices: demo.purchaseInvoices,
      moneyReceipts: demo.moneyReceipts,
      vouchers: demo.vouchers,
      customers,
      vendors,
    });
    const synced = syncAllTransactionsToJournals(
      demo.vouchers,
      reconciled.salesInvoices,
      reconciled.purchaseInvoices,
      demo.moneyReceipts,
      nextAccounts,
      demoFY,
      bankBranches
    );
    setVouchers(synced);
    StorageService.saveVouchers(synced);
    setSalesInvoices(reconciled.salesInvoices);
    StorageService.saveSalesInvoices(reconciled.salesInvoices);
    setPurchaseInvoices(reconciled.purchaseInvoices);
    StorageService.savePurchaseInvoices(reconciled.purchaseInvoices);
    setPettyCashRecords(demo.pettyCash);
    setMoneyReceipts(demo.moneyReceipts);

    persistDatasets([
      { key: 'financialYears', payload: nextFYs },
      { key: 'accounts', payload: nextAccounts },
      { key: 'vouchers', payload: synced },
      { key: 'salesInvoices', payload: reconciled.salesInvoices },
      { key: 'purchaseInvoices', payload: reconciled.purchaseInvoices },
      { key: 'pettyCashRecords', payload: demo.pettyCash },
      { key: 'moneyReceipts', payload: demo.moneyReceipts },
    ]);
  };

  const handleResetDemo = () => {
    if (!hasPermission('company.manage')) {
      setSyncError('Read-only access: Resetting demo data requires Company Manage permission.');
      return;
    }
    StorageService.resetToDefault();
    const defCompany = StorageService.getCompanyProfile();
    const defFYs = StorageService.getFinancialYears();
    const defAccounts = StorageService.getChartOfAccounts();
    const defBanks = StorageService.getBankBranches();
    const defCust = StorageService.getCustomers();
    const defVend = StorageService.getVendors();
    const defEmp = StorageService.getEmployees();
    const defVouchers = StorageService.getVouchers();
    const defSales = StorageService.getSalesInvoices();
    const defPurchases = StorageService.getPurchaseInvoices();
    const defPetty = StorageService.getPettyCashRecords();
    const defReceipts = StorageService.getMoneyReceipts();
    const defBankRec = StorageService.getBankReconciliationState();
    const defActiveFY = defFYs.find((f) => f.isCurrent) || defFYs[0];

    const reconciled = reconcileInvoicePayments({
      salesInvoices: defSales,
      purchaseInvoices: defPurchases,
      moneyReceipts: defReceipts,
      vouchers: defVouchers,
      customers: defCust,
      vendors: defVend,
    });
    const synced = syncAllTransactionsToJournals(
      defVouchers,
      reconciled.salesInvoices,
      reconciled.purchaseInvoices,
      defReceipts,
      defAccounts,
      defActiveFY,
      defBanks
    );
    StorageService.saveVouchers(synced);
    StorageService.saveSalesInvoices(reconciled.salesInvoices);
    StorageService.savePurchaseInvoices(reconciled.purchaseInvoices);

    setCompany(defCompany);
    setFinancialYears(defFYs);
    setAccounts(defAccounts);
    setBankBranches(defBanks);
    setCustomers(defCust);
    setVendors(defVend);
    setEmployees(defEmp);
    setVouchers(synced);
    setSalesInvoices(reconciled.salesInvoices);
    setPurchaseInvoices(reconciled.purchaseInvoices);
    setPettyCashRecords(defPetty);
    setMoneyReceipts(defReceipts);
    setBankReconciliation(defBankRec);
    setCurrentTab('dashboard');

    persistFullSnapshot({
      company: defCompany,
      datasets: {
        financialYears: defFYs,
        accounts: defAccounts,
        bankBranches: defBanks,
        customers: defCust,
        vendors: defVend,
        employees: defEmp,
        vouchers: synced,
        salesInvoices: reconciled.salesInvoices,
        purchaseInvoices: reconciled.purchaseInvoices,
        pettyCashRecords: defPetty,
        moneyReceipts: defReceipts,
        bankReconciliation: defBankRec,
      },
    });
  };

  const handleQuickNewVoucher = () => {
    if (!hasPermission('vouchers.create')) {
      setSyncError('You do not have permission to create vouchers.');
      return;
    }
    navigateToTab('vouchers');
    setAutoOpenNewVoucher(true);
    setTimeout(() => setAutoOpenNewVoucher(false), 500);
  };

  const handleQuickNewInvoice = () => {
    if (!hasPermission('invoicing.create')) {
      setSyncError('You do not have permission to create invoices.');
      return;
    }
    navigateToTab('sales_invoice');
    setAutoOpenNewInvoice(true);
    setTimeout(() => setAutoOpenNewInvoice(false), 500);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6 font-sans text-slate-900">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-8 flex flex-col items-center gap-4 max-w-sm w-full text-center">
          <FinTrixLogo size="md" variant="dark" />
          <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600 shrink-0" />
            <span>Verifying session...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onSignInWithGoogle={signInWithGoogle}
        onSignInWithCredentials={signInWithCredentials}
        onBootstrapInitialAdmin={bootstrapInitialAdmin}
        onRequestPasswordReset={requestPasswordReset}
        signingIn={signingIn}
        needsInitialSetup={needsInitialSetup}
        authError={authError}
        onDismissError={clearAuthError}
      />
    );
  }

  if (workspaceStatus === 'loading' || workspaceStatus === 'idle') {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6 font-sans text-slate-900">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-8 flex flex-col items-center gap-4 max-w-sm w-full text-center">
          <FinTrixLogo size="md" variant="dark" />
          <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600 shrink-0" />
            <span>Loading your accounting workspace...</span>
          </div>
        </div>
      </div>
    );
  }

  if (workspaceStatus === 'error') {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6 font-sans text-slate-900">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-8 max-w-md w-full space-y-5">
          <FinTrixLogo size="md" variant="dark" />
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-sm text-rose-800">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-rose-900">Unable to load workspace</p>
              <p className="text-xs text-rose-700 mt-1">
                {workspaceLoadError || 'Please retry or sign in with another account.'}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={signOutUser}
              className="px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg text-xs font-semibold cursor-pointer transition"
            >
              Sign Out
            </button>
            <button
              type="button"
              onClick={() => void hydrateWorkspace()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold cursor-pointer transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900">
      {/* Top Navbar */}
      <Navbar
        company={company}
        financialYears={financialYears}
        activeFY={activeFY}
        onSelectFY={handleSelectFY}
        onOpenNewVoucher={handleQuickNewVoucher}
        onOpenNewInvoice={handleQuickNewInvoice}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onResetDemo={handleResetDemo}
        currentTab={currentTab}
        userName={user.displayName}
        userUsername={user.username}
        userEmail={user.email}
        userPhotoUrl={user.photoUrl}
        userRoleName={user.roleName}
        hasLocalPassword={user.hasPassword}
        canManageFY={hasAnyPermission(['fy.manage', 'company.manage'])}
        canCreateVoucher={hasPermission('vouchers.create')}
        canCreateInvoice={hasPermission('invoicing.create')}
        canManageCompany={hasPermission('company.manage')}
        canManageRbac={hasPermission('rbac.manage')}
        onOpenUserAccess={() => navigateToTab('user_access')}
        onChangeOwnPassword={handleChangeOwnPassword}
        onSignOut={signOutUser}
      />

      {/* Non-intrusive Sync Alert */}
      {syncError && (
        <div className="no-print bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 text-xs text-amber-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{syncError}</span>
          </div>
          <button
            type="button"
            onClick={() => setSyncError(null)}
            className="text-amber-700 hover:text-amber-900 p-0.5 cursor-pointer"
            aria-label="Dismiss sync warning"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex w-full">
        {/* Mobile menu trigger */}
        <div className="lg:hidden no-print fixed bottom-4 right-4 z-40">
          <button
            onClick={() => setIsOpenMobile(!isOpenMobile)}
            className="p-3.5 bg-emerald-600 text-white rounded-full shadow-lg hover:bg-emerald-500 transition active:scale-95 flex items-center justify-center"
            aria-label="Toggle navigation menu"
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>

        {/* Sidebar */}
        <Sidebar
          currentTab={currentTab}
          onSelectTab={navigateToTab}
          isOpenMobile={isOpenMobile}
          onCloseMobile={() => setIsOpenMobile(false)}
          permissions={user.permissions}
        />

        {/* Content Area */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-7xl mx-auto w-full space-y-6">
            {currentTab === 'dashboard' && hasPermission('dashboard.view') && (
            <Dashboard
              company={company}
              activeFY={activeFY}
              vouchers={vouchers}
              salesInvoices={salesInvoices}
              purchaseInvoices={purchaseInvoices}
              bankBranches={bankBranches}
              accounts={accounts}
              onNavigate={navigateToTab}
              onViewVoucher={(v) => setViewingVoucher(v)}
            />
          )}

          {currentTab === 'account_setup' && hasPermission('company.manage') && (
            <AccountSetup
              company={company}
              onSaveCompany={handleSaveCompany}
              onResetDemo={handleResetDemo}
              onClearTransactions={handleClearTransactions}
              onEraseAllData={handleEraseAllData}
              onClearOpeningBalances={handleClearOpeningBalances}
              onLoadDemoData={handleLoadDemoData}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              transactionCounts={{
                vouchers: vouchers.length,
                salesInvoices: salesInvoices.length,
                purchaseInvoices: purchaseInvoices.length,
                pettyCash: pettyCashRecords.length,
                moneyReceipts: moneyReceipts.length,
              }}
            />
          )}

          {currentTab === 'fy_setup' && hasPermission('fy.manage') && (
            <FinancialYearSetup
              financialYears={financialYears}
              onSaveFYs={handleSaveFYs}
              onSetActiveFY={handleSelectFY}
            />
          )}

          {currentTab === 'coa' && hasAnyPermission(['coa.view', 'coa.manage']) && (
            <ChartOfAccounts
              company={company}
              accounts={accounts}
              onSaveAccounts={handleSaveAccounts}
            />
          )}

          {currentTab === 'user_access' && hasPermission('rbac.manage') && (
            <UserAccessControl />
          )}

          {currentTab === 'vouchers' && (
            <VoucherManager
              company={company}
              activeFY={activeFY}
              vouchers={vouchers}
              accounts={accounts}
              bankBranches={bankBranches}
              customers={customers}
              vendors={vendors}
              employees={employees}
              salesInvoices={salesInvoices}
              purchaseInvoices={purchaseInvoices}
              onSaveVouchers={handleSaveVouchers}
              onViewPrintVoucher={(v) => setViewingVoucher(v)}
              initialOpenModal={autoOpenNewVoucher}
            />
          )}

          {(currentTab === 'sales_invoice' || currentTab === 'purchase_invoice') && (
            <Invoicing
              company={company}
              activeFY={activeFY}
              salesInvoices={salesInvoices}
              purchaseInvoices={purchaseInvoices}
              bankBranches={bankBranches}
              customers={customers}
              vendors={vendors}
              vouchers={vouchers}
              moneyReceipts={moneyReceipts}
              onViewVoucher={(v) => setViewingVoucher(v)}
              onSaveSalesInvoices={handleSaveSalesInvoices}
              onSavePurchaseInvoices={handleSavePurchaseInvoices}
              onViewPrintSalesInvoice={(inv) => setViewingSalesInvoice(inv)}
              onViewPrintPurchaseInvoice={(bill) => setViewingPurchaseInvoice(bill)}
              initialType={currentTab === 'purchase_invoice' ? 'purchase' : 'sales'}
              initialOpenModal={autoOpenNewInvoice}
            />
          )}

          {currentTab === 'money_receipt' && (
            <MoneyReceiptManager
              company={company}
              activeFY={activeFY}
              moneyReceipts={moneyReceipts}
              customers={customers}
              accounts={accounts}
              bankBranches={bankBranches}
              salesInvoices={salesInvoices}
              vouchers={vouchers}
              onSaveMoneyReceipts={handleSaveMoneyReceipts}
              onSaveSalesInvoices={handleSaveSalesInvoices}
              onSaveVouchers={handleSaveVouchers}
              onViewPrintReceipt={(mr) => setViewingMoneyReceipt(mr)}
              onViewVoucher={(v) => setViewingVoucher(v)}
            />
          )}

          {(currentTab === 'customer_list' ||
            currentTab === 'vendor_list' ||
            currentTab === 'employee_list' ||
            currentTab === 'bank_list') && (
            <MasterLists
              company={company}
              accounts={accounts}
              bankBranches={bankBranches}
              customers={customers}
              vendors={vendors}
              employees={employees}
              onSaveBanks={handleSaveBanks}
              onSaveCustomers={handleSaveCustomers}
              onSaveVendors={handleSaveVendors}
              onSaveEmployees={handleSaveEmployees}
              initialTab={currentTab === 'bank_list' ? 'customer_list' : (currentTab as any)}
            />
          )}

          {currentTab === 'ledger_report' && (
            <LedgerReport
              company={company}
              accounts={accounts}
              vouchers={vouchers}
              activeFY={activeFY}
              financialYears={financialYears}
              onSelectFY={handleSelectFY}
            />
          )}

          {currentTab === 'sub_ledger_report' && (
            <SubLedgerReport
              company={company}
              accounts={accounts}
              customers={customers}
              vendors={vendors}
              employees={employees}
              banks={bankBranches}
              vouchers={vouchers}
              salesInvoices={salesInvoices}
              purchaseInvoices={purchaseInvoices}
              activeFY={activeFY}
              financialYears={financialYears}
              onSelectFY={handleSelectFY}
            />
          )}

          {currentTab === 'trial_balance' && (
            <TrialBalance
              company={company}
              accounts={accounts}
              vouchers={vouchers}
              activeFY={activeFY}
              financialYears={financialYears}
              onSelectFY={handleSelectFY}
            />
          )}

          {currentTab === 'pnl' && (
            <ProfitAndLoss
              company={company}
              accounts={accounts}
              vouchers={vouchers}
              activeFY={activeFY}
              financialYears={financialYears}
              onSelectFY={handleSelectFY}
            />
          )}

          {currentTab === 'balance_sheet' && (
            <BalanceSheet
              company={company}
              accounts={accounts}
              vouchers={vouchers}
              activeFY={activeFY}
              financialYears={financialYears}
              onSelectFY={handleSelectFY}
            />
          )}

          {currentTab === 'bank_reconciliation' && (
            <BankReconciliation
              company={company}
              banks={bankBranches}
              accounts={accounts}
              vouchers={vouchers}
              activeFY={activeFY}
              financialYears={financialYears}
              onSelectFY={handleSelectFY}
              onSaveVouchers={handleSaveVouchers}
              onViewVoucher={(v) => setViewingVoucher(v)}
              bankReconciliationState={bankReconciliation}
              onSaveBankReconciliationState={handleSaveBankReconciliationState}
            />
          )}

          {currentTab === 'petty_cash' && (
            <PettyCashStatement
              company={company}
              pettyCashRecords={pettyCashRecords}
              accounts={accounts}
              vouchers={vouchers}
              activeFY={activeFY}
              financialYears={financialYears}
              onSelectFY={handleSelectFY}
              onSaveVouchers={handleSaveVouchers}
              onSaveRecords={handleSavePettyCash}
              onViewVoucher={(v) => setViewingVoucher(v)}
            />
          )}

          {currentTab === 'receivable_summary' && (
            <ReceivableSummary
              company={company}
              customers={customers}
              salesInvoices={salesInvoices}
              vouchers={vouchers}
              moneyReceipts={moneyReceipts}
              activeFY={activeFY}
              financialYears={financialYears}
              onSelectFY={handleSelectFY}
            />
          )}

          {currentTab === 'payable_summary' && (
            <PayableSummary
              company={company}
              vendors={vendors}
              purchaseInvoices={purchaseInvoices}
              vouchers={vouchers}
              activeFY={activeFY}
              financialYears={financialYears}
              onSelectFY={handleSelectFY}
            />
          )}

          {currentTab === 'custom_report' && (
            <CustomReportGenerator
              company={company}
              accounts={accounts}
              vouchers={vouchers}
              activeFY={activeFY}
              financialYears={financialYears}
              onSelectFY={handleSelectFY}
            />
          )}
        </div>
      </main>
      </div>

      {/* Print / View Modals */}
      {viewingVoucher && (
        <VoucherPrintModal
          voucher={viewingVoucher}
          company={company}
          onClose={() => setViewingVoucher(null)}
        />
      )}

      {(viewingSalesInvoice || viewingPurchaseInvoice) && (
        <InvoicePrintModal
          salesInvoice={viewingSalesInvoice}
          purchaseInvoice={viewingPurchaseInvoice}
          company={company}
          onUpdateSalesInvoiceBank={handleUpdateSalesInvoiceBank}
          onClose={() => {
            setViewingSalesInvoice(null);
            setViewingPurchaseInvoice(null);
          }}
        />
      )}

      {viewingMoneyReceipt && (
        <MoneyReceiptPrintModal
          receipt={viewingMoneyReceipt}
          company={company}
          onClose={() => setViewingMoneyReceipt(null)}
        />
      )}
    </div>
  );
}
