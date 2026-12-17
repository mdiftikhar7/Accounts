import React, { useState, useEffect, useRef } from 'react';
import { 
  Building2, 
  Settings, 
  Save, 
  RotateCcw, 
  CheckCircle2, 
  DollarSign, 
  Briefcase, 
  Trash2, 
  Database, 
  Download, 
  Upload, 
  AlertTriangle, 
  Sparkles, 
  ShieldAlert, 
  X,
  RefreshCw,
  FolderTree,
  Users,
  Landmark,
  Plus,
  Star
} from 'lucide-react';
import { CompanyProfile, CompanyBankAccount, BusinessFormat, NumberingSystem } from '../types';

interface AccountSetupProps {
  company: CompanyProfile;
  onSaveCompany: (updated: CompanyProfile) => void;
  onResetDemo: () => void;
  onClearTransactions: () => void;
  onEraseAllData: () => void;
  onClearOpeningBalances: () => void;
  onLoadDemoData: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonString: string) => void;
  transactionCounts: {
    vouchers: number;
    salesInvoices: number;
    purchaseInvoices: number;
    pettyCash: number;
    moneyReceipts?: number;
  };
}

type ConfirmActionType = 
  | 'erase_all' 
  | 'clear_transactions' 
  | 'clear_balances' 
  | 'factory_reset' 
  | 'load_demo' 
  | null;

export const AccountSetup: React.FC<AccountSetupProps> = ({
  company,
  onSaveCompany,
  onResetDemo,
  onClearTransactions,
  onEraseAllData,
  onClearOpeningBalances,
  onLoadDemoData,
  onExportBackup,
  onImportBackup,
  transactionCounts,
}) => {
  const normalizeCompanyBankSwift = (profile: CompanyProfile): CompanyProfile => ({
    ...profile,
    bankAccounts: (profile.bankAccounts || []).map((b) => ({
      ...b,
      swiftCode: b.swiftCode ? b.swiftCode.trim().toUpperCase() : '',
    })),
  });

  const [formData, setFormData] = useState<CompanyProfile>(() => normalizeCompanyBankSwift({ ...company }));
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'warning' | 'info'; text: string } | null>(null);

  useEffect(() => {
    setFormData(normalizeCompanyBankSwift({ ...company }));
  }, [company]);
  
  // In-UI Confirmation Modal state (NO window.confirm or window.alert)
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    type: ConfirmActionType;
    title: string;
    description: string;
    items: string[];
    confirmButtonText: string;
    confirmButtonColor: 'rose' | 'amber' | 'indigo' | 'slate';
  }>({
    isOpen: false,
    type: null,
    title: '',
    description: '',
    items: [],
    confirmButtonText: '',
    confirmButtonColor: 'rose',
  });

  const [showImportModal, setShowImportModal] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const businessFormats: { id: BusinessFormat; title: string; desc: string }[] = [
    {
      id: 'trading',
      title: 'Commercial Trading & Distribution',
      desc: 'Inventory purchase & resale, trade debtors, delivery challan, NBR Mushak 6.3 tax invoicing.',
    },
    {
      id: 'manufacturing',
      title: 'Industrial Manufacturing',
      desc: 'Raw materials, factory direct labor, WIP, finished goods inventory, Mushak 4.3 input-output coefficient.',
    },
    {
      id: 'service',
      title: 'Service & IT Consultancy',
      desc: 'Service billing, client retainer, professional fees, withholding TDS/AIT and VDS deductions.',
    },
    {
      id: 'contractor',
      title: 'Engineering & Construction Contractor',
      desc: 'Project-wise costing, running bill submission, retention money, security deposit, work orders.',
    },
    {
      id: 'logistics',
      title: 'Logistics, Freight & Fleet Transport (লজিস্টিকস ও পরিবহন)',
      desc: 'Freight forwarding, C&F agent billing, cargo transport, port demurrages, fleet fuel/maintenance, and trip consignment billing.',
    },
    {
      id: 'ngo',
      title: 'NGO & Non-Profit Development',
      desc: 'Donor grant accounting, fund receipt vouchers, project cost centers, NGO Affairs Bureau compliance.',
    },
  ];

  const bangladeshDistricts = [
    'Dhaka', 'Chattogram', 'Gazipur', 'Narayanganj', 'Sylhet', 'Rajshahi',
    'Khulna', 'Barishal', 'Rangpur', 'Mymensingh', 'Comilla', 'Bogura',
    'Cox\'s Bazar', 'Jessore', 'Dinajpur', 'Tangail', 'Feni', 'Brahmanbaria'
  ];

  const sanitizeCompanyData = (data: CompanyProfile): CompanyProfile => {
    const cleanedBanks = (data.bankAccounts || [])
      .filter((b) => b.bankName.trim() !== '' || b.accountNumber.trim() !== '')
      .map((b) => ({
        ...b,
        swiftCode: b.swiftCode ? b.swiftCode.trim().toUpperCase() : '',
      }));
    if (cleanedBanks.length > 0 && !cleanedBanks.some((b) => b.isDefault)) {
      cleanedBanks[0] = { ...cleanedBanks[0], isDefault: true };
    }
    return {
      ...data,
      bankAccounts: cleanedBanks,
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeCompanyData(formData);
    setFormData(cleaned);
    onSaveCompany(cleaned);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleAddCompanyBankAccount = () => {
    const current = formData.bankAccounts || [];
    const newBank: CompanyBankAccount = {
      id: `cba-${Date.now()}`,
      bankName: '',
      branchName: '',
      accountName: formData.legalName || formData.companyName || '',
      accountNumber: '',
      routingNumber: '',
      swiftCode: '',
      accountType: 'Current',
      isDefault: current.length === 0,
    };
    setFormData({
      ...formData,
      bankAccounts: [...current, newBank],
    });
  };

  const handleUpdateCompanyBankAccount = (
    id: string,
    field: keyof CompanyBankAccount,
    value: string | boolean
  ) => {
    const normalizedValue =
      field === 'swiftCode' && typeof value === 'string' ? value.toUpperCase() : value;
    const updated = (formData.bankAccounts || []).map((b) =>
      b.id === id ? { ...b, [field]: normalizedValue } : b
    );
    setFormData({ ...formData, bankAccounts: updated });
  };

  const handleSetDefaultCompanyBank = (id: string) => {
    const updated = (formData.bankAccounts || []).map((b) => ({
      ...b,
      isDefault: b.id === id,
    }));
    const nextData = { ...formData, bankAccounts: updated };
    setFormData(nextData);
    onSaveCompany(sanitizeCompanyData(nextData));
    showNotification('success', 'Default Sales Invoice bank account updated.');
  };

  const handleRemoveCompanyBankAccount = (id: string) => {
    const remaining = (formData.bankAccounts || []).filter((b) => b.id !== id);
    if (remaining.length > 0 && !remaining.some((b) => b.isDefault)) {
      remaining[0] = { ...remaining[0], isDefault: true };
    }
    const nextData = { ...formData, bankAccounts: remaining };
    setFormData(nextData);
    onSaveCompany(sanitizeCompanyData(nextData));
  };

  const handleSaveBankAccountsOnly = () => {
    const cleaned = sanitizeCompanyData(formData);
    setFormData(cleaned);
    onSaveCompany(cleaned);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
    showNotification('success', '✓ Company Bank Accounts saved! Now selectable in Sales Invoices.');
  };

  const showNotification = (type: 'success' | 'warning' | 'info', text: string) => {
    setActionMessage({ type, text });
    setTimeout(() => setActionMessage(null), 5000);
  };

  // Open in-UI modal for ERASE ALL DATA
  const handleOpenEraseAllModal = () => {
    setConfirmModal({
      isOpen: true,
      type: 'erase_all',
      title: 'ERASE ALL SYSTEM DATA (সম্পূর্ণ ডাটা মুছুন)',
      description: 'Are you sure you want to completely erase all data in FinTrix ERP? This will perform a clean wipe so you can start with a completely empty database.',
      items: [
        'Delete all Vouchers (Journal, Payment, Receipt, Contra)',
        'Delete all Sales Invoices (Mushak 6.3) and Purchase Bills',
        'Delete all Petty Cash Expense Logs',
        'Delete all Customers, Vendors, and Employees',
        'Delete all Bank Accounts and branch routing info',
        'Reset all Account balances in the Chart of Accounts to ৳0.00'
      ],
      confirmButtonText: 'Yes, Erase All Data Now (সম্পূর্ণ ডাটা মুছে ফেলুন)',
      confirmButtonColor: 'rose',
    });
  };

  // Open in-UI modal for Clear Transactions Only
  const handleOpenClearTransactionsModal = () => {
    setConfirmModal({
      isOpen: true,
      type: 'clear_transactions',
      title: 'CLEAR ALL TRANSACTIONS (শুধু লেনদেন মুছুন)',
      description: 'This will purge all vouchers, invoices, and bills. Your Chart of Accounts, Bank Accounts, Customers, Vendors, and Employees will remain saved.',
      items: [
        `Purge ${transactionCounts.vouchers} Vouchers (JV, PV, RV, CV)`,
        `Purge ${transactionCounts.salesInvoices} Sales Invoices`,
        `Purge ${transactionCounts.purchaseInvoices} Purchase Bills`,
        `Purge ${transactionCounts.pettyCash} Petty Cash records`,
        'Keep all Customers, Vendors, Employees, and Bank accounts intact'
      ],
      confirmButtonText: 'Delete All Transactions Only (লেনদেন মুছুন)',
      confirmButtonColor: 'rose',
    });
  };

  // Open in-UI modal for Reset Balances
  const handleOpenClearBalancesModal = () => {
    setConfirmModal({
      isOpen: true,
      type: 'clear_balances',
      title: 'RESET ALL OPENING BALANCES TO ৳0.00',
      description: 'This will set the opening balance of all accounts in your Chart of Accounts to zero. No accounts or transactions will be deleted.',
      items: [
        'Set opening balance of all Asset, Liability, and Equity accounts to ৳0.00',
        'Keep all Account codes, heads, and hierarchies intact'
      ],
      confirmButtonText: 'Reset Opening Balances (জের শূন্য করুন)',
      confirmButtonColor: 'amber',
    });
  };

  // Open in-UI modal for Factory Reset
  const handleOpenFactoryResetModal = () => {
    setConfirmModal({
      isOpen: true,
      type: 'factory_reset',
      title: 'FACTORY SYSTEM RESET (ফ্যাক্টরি রিসেট)',
      description: 'Reset company profile, financial year, chart of accounts, and all settings back to original factory defaults.',
      items: [
        'Reset Company Profile back to Padma Commerce Ltd default',
        'Reset Financial Years to 2024-2027 July-June periods',
        'Wipe all transactions and custom master data'
      ],
      confirmButtonText: 'Execute Factory Reset',
      confirmButtonColor: 'rose',
    });
  };

  // Open in-UI modal for Demo Data
  const handleOpenLoadDemoModal = () => {
    setConfirmModal({
      isOpen: true,
      type: 'load_demo',
      title: 'LOAD DEMO SAMPLE TRANSACTIONS',
      description: 'Load realistic Bangladeshi sample vouchers, invoices, and bank transactions for testing and previewing reports.',
      items: [
        'Load sample JV, PV, RV, and CV vouchers',
        'Load sample Mushak 6.3 sales invoices and purchase bills',
        'Load sample petty cash vouchers'
      ],
      confirmButtonText: 'Load Demo Records',
      confirmButtonColor: 'indigo',
    });
  };

  // Handle execution of confirmed modal action
  const handleExecuteConfirm = () => {
    const type = confirmModal.type;
    setConfirmModal({ ...confirmModal, isOpen: false, type: null });

    if (type === 'erase_all') {
      onEraseAllData();
      showNotification('success', '✓ SUCCESS: All system data has been erased! You now have a 100% clean, empty slate.');
    } else if (type === 'clear_transactions') {
      onClearTransactions();
      showNotification('success', '✓ SUCCESS: All vouchers, invoices, and transactions have been deleted! Ledgers are ready for new entries.');
    } else if (type === 'clear_balances') {
      onClearOpeningBalances();
      showNotification('success', '✓ SUCCESS: All account opening balances have been reset to ৳0.00.');
    } else if (type === 'factory_reset') {
      onResetDemo();
      showNotification('warning', '✓ Factory defaults restored.');
    } else if (type === 'load_demo') {
      onLoadDemoData();
      showNotification('info', '✓ Sample demonstration transactions loaded successfully.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        setImportJson(content);
        setShowImportModal(true);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleProcessImport = () => {
    try {
      JSON.parse(importJson);
      onImportBackup(importJson);
      setShowImportModal(false);
      setImportJson('');
      setImportError('');
      showNotification('success', '✓ System backup restored successfully!');
    } catch {
      setImportError('Invalid JSON format. Please upload or paste a valid FinTrix backup file.');
    }
  };

  const totalTxCount = transactionCounts.vouchers + transactionCounts.salesInvoices + transactionCounts.purchaseInvoices + transactionCounts.pettyCash;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center">
            <Settings className="w-5 h-5 text-emerald-600 mr-2" />
            Account Setup &amp; Settings Module
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure company legal registration, operational model, and manage system database &amp; transaction clean controls.
          </p>
        </div>

        {saveSuccess && (
          <div className="flex items-center text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
            <CheckCircle2 className="w-4 h-4 mr-1.5" />
            Company Profile Saved Successfully!
          </div>
        )}

        {actionMessage && (
          <div
            className={`flex items-center text-xs font-semibold px-4 py-2 rounded-lg border shadow-xs animate-fade-in ${
              actionMessage.type === 'success'
                ? 'text-emerald-900 bg-emerald-100 border-emerald-300'
                : actionMessage.type === 'warning'
                ? 'text-amber-900 bg-amber-100 border-amber-300'
                : 'text-blue-900 bg-blue-100 border-blue-300'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 mr-2 shrink-0" />
            <span>{actionMessage.text}</span>
          </div>
        )}
      </div>

      {/* SECTION: SYSTEM DATA & TRANSACTION CLEAN CONTROLS */}
      <div className="bg-white p-6 rounded-xl border border-slate-200/90 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-4 gap-2">
          <div className="flex items-center space-x-2.5">
            <Database className="w-5 h-5 text-emerald-700" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                System Data &amp; Transaction Clean Controls (ডাটা ও ট্রানজেকশন কন্ট্রোল)
              </h2>
              <p className="text-xs text-slate-500">
                Erase all data, delete sample transactions, reset account balances, or manage offline backups.
              </p>
            </div>
          </div>
          <span
            className={`text-xs font-mono font-semibold self-start sm:self-auto ${
              totalTxCount > 0
                ? 'text-amber-800'
                : 'text-emerald-700'
            }`}
          >
            {totalTxCount > 0 ? `${totalTxCount} Active Transactions` : 'Clean Slate (0 Transactions)'}
          </span>
        </div>

        {/* PRIMARY ACTION: ERASE ALL DATA FULL BANNER */}
        <div className="p-5 rounded-xl border border-rose-200 bg-rose-50/70 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 text-rose-900 font-bold text-sm">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <span>Erase All Data (সম্পূর্ণ ডাটা মুছে নতুনভাবে শুরু করুন)</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed max-w-2xl">
              Permanently purges <strong>all transactions</strong>, <strong>all customers</strong>, <strong>vendors</strong>, <strong>employees</strong>, <strong>bank accounts</strong>, and resets all account balances to <strong>৳0.00</strong>. You will have a 100% fresh, blank database.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenEraseAllModal}
            className="inline-flex items-center justify-center space-x-2 px-4 py-2.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-xs font-bold transition active:scale-95 shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>ERASE ALL DATA NOW</span>
          </button>
        </div>

        {/* 4 GRANULAR DATA CONTROL TILES */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-1">
          {/* Tile 1: Clear Transactions Only */}
          <div className="p-4 rounded-xl border border-rose-200 bg-white hover:border-rose-300 transition space-y-3 flex flex-col justify-between shadow-2xs">
            <div>
              <div className="flex items-center space-x-1.5 text-rose-900 font-bold text-xs uppercase">
                <Trash2 className="w-4 h-4 text-rose-600" />
                <span>Transactions Only</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                Deletes all Vouchers &amp; Invoices. Keeps Chart of Accounts, Customers &amp; Vendors intact.
              </p>
              <div className="text-[10px] text-slate-400 font-mono mt-2 space-y-0.5">
                <div>• {transactionCounts.vouchers} Vouchers</div>
                <div>• {transactionCounts.salesInvoices} Sales Invoices</div>
                <div>• {transactionCounts.purchaseInvoices} Purchase Bills</div>
                <div>• {transactionCounts.moneyReceipts ?? 0} Money Receipts</div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenClearTransactionsModal}
              className="w-full inline-flex items-center justify-center space-x-1.5 px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition active:scale-98"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Transactions</span>
            </button>
          </div>

          {/* Tile 2: Reset Opening Balances */}
          <div className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition space-y-3 flex flex-col justify-between shadow-2xs">
            <div>
              <div className="flex items-center space-x-1.5 text-slate-900 font-bold text-xs uppercase">
                <RotateCcw className="w-4 h-4 text-amber-600" />
                <span>Opening Balances</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                Resets the starting balance of all accounts in the Chart of Accounts to <strong>৳ 0.00</strong>.
              </p>
              <p className="text-[10px] text-slate-400 mt-2">
                All account codes &amp; classifications remain saved.
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenClearBalancesModal}
              className="w-full inline-flex items-center justify-center space-x-1.5 px-3 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-bold transition active:scale-98"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to ৳0.00</span>
            </button>
          </div>

          {/* Tile 3: Data Backup & Restore */}
          <div className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition space-y-3 flex flex-col justify-between shadow-2xs">
            <div>
              <div className="flex items-center space-x-1.5 text-slate-900 font-bold text-xs uppercase">
                <Database className="w-4 h-4 text-emerald-600" />
                <span>Backup &amp; Restore</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                Download an offline JSON snapshot or restore a previously saved backup file.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center justify-center space-x-1 px-2 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition"
                title="Export JSON Backup"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Backup</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center space-x-1 px-2 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-bold transition"
                title="Restore Backup"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-600" />
                <span>Restore</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleFileUpload}
              />
            </div>
          </div>

          {/* Tile 4: Sample Demo Records */}
          <div className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition space-y-3 flex flex-col justify-between shadow-2xs">
            <div>
              <div className="flex items-center space-x-1.5 text-slate-900 font-bold text-xs uppercase">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <span>Demo &amp; Defaults</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                Load sample demo records to preview reports, or perform a factory settings reset.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleOpenLoadDemoModal}
                className="inline-flex items-center justify-center space-x-1 px-2 py-2 border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-800 rounded-lg text-[11px] font-bold transition"
              >
                <Sparkles className="w-3 h-3 text-indigo-600" />
                <span>Demo</span>
              </button>

              <button
                type="button"
                onClick={handleOpenFactoryResetModal}
                className="inline-flex items-center justify-center space-x-1 px-2 py-2 border border-slate-200 text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg text-[11px] font-semibold transition"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Factory</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Business Format Selection Card */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center space-x-2">
            <Briefcase className="w-5 h-5 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              1. Business Format &amp; Operational Model
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Select your industry operational model. The system tailors default accounts, invoice terminology, and tax classifications to match your workflow.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
            {businessFormats.map((fmt) => {
              const isSelected = formData.businessFormat === fmt.id;
              return (
                <div
                  key={fmt.id}
                  onClick={() => setFormData({ ...formData, businessFormat: fmt.id })}
                  className={`p-4 rounded-xl border cursor-pointer transition relative ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50/60 ring-2 ring-emerald-500/20 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-sm text-slate-900">{fmt.title}</span>
                    {isSelected && (
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 ring-4 ring-emerald-100" />
                    )}
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">{fmt.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Company Identification & NBR Tax Info */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-5">
          <div className="flex items-center space-x-2">
            <Building2 className="w-5 h-5 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              2. Company Identity &amp; Statutory Registration (Bangladesh)
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Company Display Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.companyName}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Registered Legal Entity Name
              </label>
              <input
                type="text"
                value={formData.legalName}
                onChange={(e) => setFormData({ ...formData, legalName: e.target.value })}
                className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Business Identification Number (BIN / NBR VAT) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. 003418921-0101 (13 or 9 digits)"
                value={formData.binNumber}
                onChange={(e) => setFormData({ ...formData, binNumber: e.target.value })}
                className="w-full text-xs font-mono font-medium border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
              <span className="text-[10px] text-slate-400">Required on all Mushak 6.3 tax invoices</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Taxpayer Identification Number (e-TIN)
              </label>
              <input
                type="text"
                placeholder="12-digit e-TIN number"
                value={formData.tinNumber}
                onChange={(e) => setFormData({ ...formData, tinNumber: e.target.value })}
                className="w-full text-xs font-mono font-medium border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Trade License Number
              </label>
              <input
                type="text"
                placeholder="e.g. TRAD/DNCC/024891/2024"
                value={formData.tradeLicenseNo}
                onChange={(e) => setFormData({ ...formData, tradeLicenseNo: e.target.value })}
                className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                VAT Registration Circle / Area
              </label>
              <input
                type="text"
                placeholder="e.g. Gulshan Circle, Dhaka North"
                value={formData.vatRegistrationNo}
                onChange={(e) => setFormData({ ...formData, vatRegistrationNo: e.target.value })}
                className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Contact Details */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Official Phone</label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Accounts Email</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">District (Zila)</label>
              <select
                value={formData.district}
                onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                {bangladeshDistricts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Registered Address / Head Office</label>
            <textarea
              rows={2}
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          {/* Multiple Company Bank Accounts Subsection */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start space-x-2">
                <Landmark className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Company Bank Accounts for Sales Invoices (ব্যাংক একাউন্টসমূহ)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Add multiple bank accounts here. You can choose which bank details appear when creating or printing each Sales Invoice.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleAddCompanyBankAccount}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Bank Account</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveBankAccountsOnly}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Banks</span>
                </button>
              </div>
            </div>

            {(formData.bankAccounts || []).length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-500">
                No bank accounts added yet. Click <strong>+ Add Bank Account</strong> to add your company&apos;s bank details for Sales Invoices.
              </div>
            ) : (
              <div className="space-y-3">
                {(formData.bankAccounts || []).map((bank, idx) => (
                  <div
                    key={bank.id}
                    className={`p-3.5 rounded-xl border transition space-y-3 ${
                      bank.isDefault
                        ? 'border-emerald-300 bg-emerald-50/40'
                        : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-800">
                          Bank Account #{idx + 1}
                        </span>
                        {bank.isDefault ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold uppercase">
                            <Star className="w-3 h-3 fill-emerald-600 text-emerald-600" />
                            Default for Sales Invoice
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultCompanyBank(bank.id)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 border border-slate-300 text-[10px] font-semibold transition"
                          >
                            <Star className="w-3 h-3" />
                            Set as Default
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveCompanyBankAccount(bank.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 rounded-md transition"
                        title="Remove Bank Account"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Bank Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Dutch-Bangla Bank PLC"
                          value={bank.bankName}
                          onChange={(e) => handleUpdateCompanyBankAccount(bank.id, 'bankName', e.target.value)}
                          className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Branch Name
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Gulshan Corporate Branch, Dhaka"
                          value={bank.branchName}
                          onChange={(e) => handleUpdateCompanyBankAccount(bank.id, 'branchName', e.target.value)}
                          className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Account Name / Title
                        </label>
                        <input
                          type="text"
                          placeholder="Account Holder Name"
                          value={bank.accountName}
                          onChange={(e) => handleUpdateCompanyBankAccount(bank.id, 'accountName', e.target.value)}
                          className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Account Number <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. 101.120.45892"
                          value={bank.accountNumber}
                          onChange={(e) => handleUpdateCompanyBankAccount(bank.id, 'accountNumber', e.target.value)}
                          className="w-full text-xs font-mono font-semibold border border-slate-300 rounded-lg p-2 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Account Type
                        </label>
                        <select
                          value={bank.accountType || 'Current'}
                          onChange={(e) => handleUpdateCompanyBankAccount(bank.id, 'accountType', e.target.value)}
                          className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        >
                          <option value="Current">Current (CD)</option>
                          <option value="Savings">Savings (SB)</option>
                          <option value="SND">SND / STD</option>
                          <option value="CC/OD">CC / OD</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Routing No.
                          </label>
                          <input
                            type="text"
                            placeholder="9-digit"
                            value={bank.routingNumber || ''}
                            onChange={(e) => handleUpdateCompanyBankAccount(bank.id, 'routingNumber', e.target.value)}
                            className="w-full text-xs font-mono border border-slate-300 rounded-lg p-2 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            SWIFT Code
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. DBBLBDDH"
                            value={bank.swiftCode || ''}
                            onChange={(e) => handleUpdateCompanyBankAccount(bank.id, 'swiftCode', e.target.value.toUpperCase())}
                            className="w-full text-xs font-mono uppercase border border-slate-300 rounded-lg p-2 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Currency & Financial Formatting Card */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center space-x-2">
            <DollarSign className="w-5 h-5 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              3. Currency &amp; Numbering Format
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Currency Code</label>
              <input
                type="text"
                value={formData.currency}
                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Currency Symbol</label>
              <select
                value={formData.currencySymbol}
                onChange={(e) => setFormData({ ...formData, currencySymbol: e.target.value })}
                className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                <option value="৳">৳ (Taka Bengali Symbol)</option>
                <option value="Tk">Tk (Taka Text)</option>
                <option value="$">$ (Dollar)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Numbering Grouping</label>
              <select
                value={formData.numberingSystem}
                onChange={(e) => setFormData({ ...formData, numberingSystem: e.target.value as NumberingSystem })}
                className="w-full text-xs font-semibold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                <option value="bangladesh">Bangladesh (12,34,567.00 - Lakh/Crore)</option>
                <option value="international">International (1,234,567.00 - Millions)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Default NBR VAT Rate</label>
              <div className="relative">
                <input
                  type="number"
                  step="0.5"
                  value={formData.defaultVatPercent}
                  onChange={(e) => setFormData({ ...formData, defaultVatPercent: parseFloat(e.target.value) || 0 })}
                  className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 pr-8 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
                <span className="absolute right-3 top-2.5 text-xs font-bold text-slate-400">%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-2">
          <div className="text-xs text-slate-500">
            Last Updated: <span className="font-mono font-medium text-slate-700">{new Date().toLocaleDateString('en-GB')}</span>
          </div>

          <button
            type="submit"
            className="inline-flex items-center space-x-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs sm:text-sm font-bold shadow-md transition active:scale-95"
          >
            <Save className="w-4 h-4" />
            <span>Save Profile &amp; Settings</span>
          </button>
        </div>
      </form>

      {/* IN-UI CONFIRMATION MODAL (Replaces blocked window.confirm) */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-300 animate-scale-in">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div className="flex items-center space-x-2 text-rose-600">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h3 className="text-base font-bold text-slate-900 leading-tight">
                  {confirmModal.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModal({ ...confirmModal, isOpen: false, type: null })}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              {confirmModal.description}
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 mb-5">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1.5">
                Actions that will be performed:
              </span>
              <ul className="text-xs text-slate-600 space-y-1.5">
                {confirmModal.items.map((it, idx) => (
                  <li key={idx} className="flex items-start space-x-1.5">
                    <span className="text-rose-500 font-bold">•</span>
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex justify-end space-x-2.5">
              <button
                type="button"
                onClick={() => setConfirmModal({ ...confirmModal, isOpen: false, type: null })}
                className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                Cancel (বাতিল)
              </button>
              <button
                type="button"
                onClick={handleExecuteConfirm}
                className={`px-4 py-2 text-white rounded-xl text-xs font-bold transition shadow-md active:scale-95 ${
                  confirmModal.confirmButtonColor === 'rose'
                    ? 'bg-rose-700 hover:bg-rose-800'
                    : confirmModal.confirmButtonColor === 'amber'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {confirmModal.confirmButtonText}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 flex items-center mb-2">
              <Upload className="w-5 h-5 text-emerald-600 mr-2" />
              Restore FinTrix System Backup
            </h3>
            <p className="text-xs text-slate-500 mb-3">
              Paste or review your backup JSON data below to restore your accounting books.
            </p>

            {importError && (
              <div className="mb-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-lg">
                {importError}
              </div>
            )}

            <textarea
              rows={8}
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              placeholder="Paste JSON backup content here..."
              className="w-full font-mono text-[11px] p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none mb-4"
            />

            <div className="flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => {
                  setShowImportModal(false);
                  setImportJson('');
                  setImportError('');
                }}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleProcessImport}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow-xs"
              >
                Confirm &amp; Restore Backup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
