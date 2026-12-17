import React, { useState, useMemo } from 'react';
import { 
  BookMarked, 
  Plus, 
  Search, 
  Edit3, 
  Trash2, 
  AlertCircle, 
  X, 
  Check, 
  Folder, 
  FolderTree, 
  ChevronRight, 
  ChevronDown, 
  Zap, 
  Download, 
  Layers, 
  CheckCircle2, 
  Wallet, 
  Scale, 
  CornerDownRight,
  Filter,
  RefreshCw,
  Info
} from 'lucide-react';
import { AccountHead, AccountType, AccountCategory, CompanyProfile } from '../types';
import { formatBDT } from '../utils/formatters';

interface ChartOfAccountsProps {
  company: CompanyProfile;
  accounts: AccountHead[];
  onSaveAccounts: (updated: AccountHead[]) => void;
}

// Category Human-readable metadata
const CATEGORY_LABELS: Record<AccountCategory, string> = {
  current_asset: 'Current Asset (চলতি সম্পদ)',
  non_current_asset: 'Non-Current / Fixed Asset (স্থায়ী সম্পদ)',
  current_liability: 'Current Liability (চলতি দায়)',
  long_term_liability: 'Long Term Liability (দীর্ঘমেয়াদী দায়)',
  capital_equity: 'Capital & Equity (মূলধন ও ইকুইটি)',
  operating_revenue: 'Operating Revenue (পরিচালন আয়)',
  direct_expense: 'Direct Expense / COGS (বিক্রিত পণ্যের ব্যয়)',
  indirect_expense: 'Indirect Expense (পরোক্ষ ব্যয়)',
  administrative_expense: 'Admin & Operating Expense (প্রশাসনিক ও পরিচালন ব্যয়)',
  financial_expense: 'Financial Expense (আর্থিক ব্যয়)',
};

const TYPE_CONFIG: Record<AccountType, { label: string; badge: string; border: string; range: string }> = {
  asset: { 
    label: 'Asset (সম্পদ)', 
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    border: 'border-l-emerald-500',
    range: '1000'
  },
  liability: { 
    label: 'Liability (দায়)', 
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    border: 'border-l-rose-500',
    range: '2000'
  },
  equity: { 
    label: 'Equity (মূলধন)', 
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    border: 'border-l-indigo-500',
    range: '3000'
  },
  revenue: { 
    label: 'Revenue (আয়)', 
    badge: 'bg-teal-50 text-teal-700 border-teal-200',
    border: 'border-l-teal-500',
    range: '4000'
  },
  expense: { 
    label: 'Expense (ব্যয়)', 
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    border: 'border-l-amber-500',
    range: '5000-7000'
  },
};

/**
 * Intelligent Sequential Head Code Generator
 * Calculates next sequential account code based on parent account or major type
 */
export function generateNextAccountCode(
  accounts: AccountHead[],
  parentId?: string | null,
  type?: AccountType,
  category?: AccountCategory
): string {
  // If parentId is specified, find the next child code under that parent
  if (parentId) {
    const parent = accounts.find((a) => a.id === parentId);
    if (parent) {
      const parentNum = parseInt(parent.code, 10);
      const siblingChildren = accounts.filter((a) => a.parentId === parentId);
      
      if (siblingChildren.length > 0) {
        const childNumbers = siblingChildren
          .map((c) => parseInt(c.code, 10))
          .filter((n) => !isNaN(n));

        if (childNumbers.length > 0) {
          const maxChild = Math.max(...childNumbers);
          // Determine step size: if numbers are divisible by 10 or 100, step by 10 or 1
          const step = maxChild % 10 === 0 && maxChild >= 1000 ? 10 : 1;
          let candidate = maxChild + step;
          while (accounts.some((a) => a.code === candidate.toString())) {
            candidate += step;
          }
          return candidate.toString();
        }
      }

      // If parent has no children yet
      if (!isNaN(parentNum)) {
        let candidate = parentNum + 10;
        if (accounts.some((a) => a.code === candidate.toString())) {
          candidate = parentNum + 1;
        }
        while (accounts.some((a) => a.code === candidate.toString())) {
          candidate += 1;
        }
        return candidate.toString();
      }
    }
  }

  // Fallback by Major Type
  const baseRangeByType: Record<AccountType, number> = {
    asset: 1000,
    liability: 2000,
    equity: 3000,
    revenue: 4000,
    expense: 6000,
  };

  const chosenType = type || 'asset';
  const baseStart = baseRangeByType[chosenType];
  const sameTypeAccounts = accounts.filter((a) => a.type === chosenType);
  const numericCodes = sameTypeAccounts
    .map((a) => parseInt(a.code, 10))
    .filter((n) => !isNaN(n));

  if (numericCodes.length > 0) {
    let candidate = Math.max(...numericCodes) + 10;
    while (accounts.some((a) => a.code === candidate.toString())) {
      candidate += 10;
    }
    return candidate.toString();
  }

  return (baseStart + 100).toString();
}

export const ChartOfAccounts: React.FC<ChartOfAccountsProps> = ({
  company,
  accounts,
  onSaveAccounts,
}) => {
  // Navigation & Filter State
  const [activeTab, setActiveTab] = useState<'all' | AccountType>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [onlyLiquidFunds, setOnlyLiquidFunds] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'tree'>('table');
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [collapsedNodes, setCollapsedNodes] = useState<Record<string, boolean>>({});

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AccountHead | null>(null);
  const [deletingAccount, setDeletingAccount] = useState<AccountHead | null>(null);
  const [alertNotice, setAlertNotice] = useState<string | null>(null);

  // Form Fields
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<AccountType>('asset');
  const [category, setCategory] = useState<AccountCategory>('current_asset');
  const [parentId, setParentId] = useState<string>('');
  const [headType, setHeadType] = useState<'general' | 'ledger' | 'sub_ledger'>('ledger');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [isBankOrCash, setIsBankOrCash] = useState(false);
  const [openingBalance, setOpeningBalance] = useState<number>(0);
  const [openingType, setOpeningType] = useState<'debit' | 'credit'>('debit');
  const [formError, setFormError] = useState('');
  const [autoGeneratedSuggestion, setAutoGeneratedSuggestion] = useState('');

  // Check if an account has children
  const hasChildren = (accId: string) => {
    return accounts.some((a) => a.parentId === accId);
  };

  // Get child count
  const getChildCount = (accId: string) => {
    return accounts.filter((a) => a.parentId === accId).length;
  };

  // Summary Metrics
  const summary = useMemo(() => {
    let totalDebit = 0;
    let totalCredit = 0;
    let liquidCount = 0;

    accounts.forEach((acc) => {
      if (acc.isBankOrCash) liquidCount++;
      const bal = Number(acc.openingBalance) || 0;
      if (bal > 0) {
        if (acc.openingType === 'debit') {
          totalDebit += bal;
        } else {
          totalCredit += bal;
        }
      }
    });

    const diff = Math.abs(totalDebit - totalCredit);
    const isBalanced = diff < 0.01;

    return {
      totalAccounts: accounts.length,
      liquidCount,
      totalDebit,
      totalCredit,
      diff,
      isBalanced,
    };
  }, [accounts]);

  // Filtered accounts for display
  const filteredAccounts = useMemo(() => {
    return accounts.filter((acc) => {
      // Type filter
      if (activeTab !== 'all' && acc.type !== activeTab) {
        return false;
      }

      // Liquid fund toggle
      if (onlyLiquidFunds && !acc.isBankOrCash) {
        return false;
      }

      // Search term
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchesCode = acc.code.toLowerCase().includes(query);
        const matchesName = acc.name.toLowerCase().includes(query);
        const matchesDesc = (acc.description || '').toLowerCase().includes(query);
        const matchesCategory = (CATEGORY_LABELS[acc.category] || '').toLowerCase().includes(query);
        if (!matchesCode && !matchesName && !matchesDesc && !matchesCategory) {
          return false;
        }
      }

      return true;
    });
  }, [accounts, activeTab, onlyLiquidFunds, searchTerm]);

  // Hierarchically ordered list for the table view
  const hierarchicalAccounts = useMemo<{ account: AccountHead; level: number }[]>(() => {
    // If searching, return the flat filtered list sorted by code
    if (searchTerm.trim() || onlyLiquidFunds) {
      return [...filteredAccounts]
        .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
        .map((account) => ({ account, level: 0 }));
    }

    const result: { account: AccountHead; level: number }[] = [];
    const visited = new Set<string>();

    const traverse = (parentId: string | null | undefined, level: number) => {
      const children = filteredAccounts
        .filter((a) => (a.parentId || null) === (parentId || null))
        .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));

      for (const child of children) {
        if (!visited.has(child.id)) {
          visited.add(child.id);
          result.push({ account: child, level });
          traverse(child.id, level + 1);
        }
      }
    };

    // If activeTab is specific, roots are either without parent or parent is outside activeTab
    traverse(null, 0);

    // Any orphans not yet added
    filteredAccounts.forEach((acc) => {
      if (!visited.has(acc.id)) {
        result.push({ account: acc, level: 0 });
      }
    });

    return result;
  }, [filteredAccounts, searchTerm, onlyLiquidFunds]);

  // Auto-generate code handler
  const handleAutoGenerateCode = (
    currentAccounts = accounts,
    targetParentId = parentId,
    targetType = type,
    targetCategory = category
  ) => {
    const nextCode = generateNextAccountCode(
      currentAccounts,
      targetParentId || null,
      targetType,
      targetCategory
    );
    setCode(nextCode);
    setAutoGeneratedSuggestion(nextCode);
    return nextCode;
  };

  // Open Create Modal
  const handleOpenCreate = (preselectedParentId?: string) => {
    setEditingAccount(null);
    setName('');
    setDescription('');
    setStatus('active');
    setIsBankOrCash(false);
    setOpeningBalance(0);
    setOpeningType('debit');
    setFormError('');

    let selectedParent = preselectedParentId || '';
    let selectedType: AccountType = activeTab !== 'all' ? activeTab : 'asset';
    let selectedCategory: AccountCategory = 'current_asset';
    let selectedHeadType: 'general' | 'ledger' = 'ledger';

    if (preselectedParentId) {
      const parentAcc = accounts.find((a) => a.id === preselectedParentId);
      if (parentAcc) {
        selectedParent = parentAcc.id;
        selectedType = parentAcc.type;
        selectedCategory = parentAcc.category;
        selectedHeadType = 'ledger';
      }
    } else {
      if (activeTab === 'asset') {
        selectedCategory = 'current_asset';
      } else if (activeTab === 'liability') {
        selectedCategory = 'current_liability';
      } else if (activeTab === 'equity') {
        selectedCategory = 'capital_equity';
      } else if (activeTab === 'revenue') {
        selectedCategory = 'operating_revenue';
      } else if (activeTab === 'expense') {
        selectedCategory = 'administrative_expense';
      }
    }

    setParentId(selectedParent);
    setType(selectedType);
    setCategory(selectedCategory);
    setHeadType(selectedHeadType);

    // Automatically generate next sequential code
    const generated = generateNextAccountCode(
      accounts,
      selectedParent || null,
      selectedType,
      selectedCategory
    );
    setCode(generated);
    setAutoGeneratedSuggestion(generated);
    setShowModal(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (acc: AccountHead) => {
    setEditingAccount(acc);
    setCode(acc.code);
    setName(acc.name);
    setDescription(acc.description || '');
    setType(acc.type);
    setCategory(acc.category);
    setParentId(acc.parentId || '');
    setHeadType(acc.headType || (hasChildren(acc.id) ? 'general' : 'ledger'));
    setStatus(acc.status || 'active');
    setIsBankOrCash(!!acc.isBankOrCash);
    setOpeningBalance(acc.openingBalance);
    setOpeningType(acc.openingType);
    setFormError('');
    setAutoGeneratedSuggestion('');
    setShowModal(true);
  };

  // Handle Parent Selection Change in Modal
  const handleParentChange = (newParentId: string) => {
    setParentId(newParentId);
    if (newParentId) {
      const p = accounts.find((a) => a.id === newParentId);
      if (p) {
        setType(p.type);
        setCategory(p.category);
        const nextCode = generateNextAccountCode(accounts, newParentId, p.type, p.category);
        setCode(nextCode);
        setAutoGeneratedSuggestion(nextCode);
        return;
      }
    }
    const nextCode = generateNextAccountCode(accounts, null, type, category);
    setCode(nextCode);
    setAutoGeneratedSuggestion(nextCode);
  };

  // Handle Type Change in Modal
  const handleTypeChange = (newType: AccountType) => {
    setType(newType);
    let defaultCat: AccountCategory = 'current_asset';
    if (newType === 'asset') defaultCat = 'current_asset';
    else if (newType === 'liability') defaultCat = 'current_liability';
    else if (newType === 'equity') defaultCat = 'capital_equity';
    else if (newType === 'revenue') defaultCat = 'operating_revenue';
    else if (newType === 'expense') defaultCat = 'administrative_expense';
    
    setCategory(defaultCat);
    const nextCode = generateNextAccountCode(accounts, parentId || null, newType, defaultCat);
    setCode(nextCode);
    setAutoGeneratedSuggestion(nextCode);
  };

  // Handle Save
  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Please provide an Account Title.');
      return;
    }

    let finalCode = code.trim();
    if (!finalCode) {
      finalCode = generateNextAccountCode(accounts, parentId || null, type, category);
    }

    // Check duplicate code
    const duplicate = accounts.find(
      (a) => a.code === finalCode && a.id !== editingAccount?.id
    );
    if (duplicate) {
      setFormError(`Account Code "${finalCode}" is already in use by "${duplicate.name}". Please choose another code or click Auto-Generate.`);
      return;
    }

    if (editingAccount) {
      const updated = accounts.map((a) =>
        a.id === editingAccount.id
          ? {
              ...a,
              code: finalCode,
              name: name.trim(),
              description: description.trim() || undefined,
              type,
              category,
              parentId: parentId || undefined,
              headType,
              status,
              isBankOrCash,
              openingBalance: Number(openingBalance) || 0,
              openingType,
            }
          : a
      );
      onSaveAccounts(updated);
    } else {
      const newAcc: AccountHead = {
        id: `acc-${Date.now()}`,
        code: finalCode,
        name: name.trim(),
        description: description.trim() || undefined,
        type,
        category,
        parentId: parentId || undefined,
        headType,
        status,
        isBankOrCash,
        openingBalance: Number(openingBalance) || 0,
        openingType,
      };
      onSaveAccounts([...accounts, newAcc]);
    }

    setShowModal(false);
  };

  // Confirm delete
  const handleConfirmDelete = () => {
    if (!deletingAccount) return;
    if (deletingAccount.isSystem) {
      setAlertNotice('Core root system accounts cannot be deleted to preserve balance sheet integrity.');
      setDeletingAccount(null);
      return;
    }
    if (hasChildren(deletingAccount.id)) {
      setAlertNotice(`Cannot delete "${deletingAccount.name}" because it contains child sub-accounts. Please delete or reassign sub-accounts first.`);
      setDeletingAccount(null);
      return;
    }

    onSaveAccounts(accounts.filter((a) => a.id !== deletingAccount.id));
    setDeletingAccount(null);
  };

  // Export to CSV
  const handleExportCSV = () => {
    const headers = ['Code', 'Account Title', 'Type', 'Category', 'Parent Code', 'Liquid Fund (Bank/Cash)', 'Opening Balance', 'Opening Type', 'Status', 'Description'];
    const rows = accounts.map((a) => {
      const parentAcc = accounts.find((p) => p.id === a.parentId);
      return [
        `"${a.code}"`,
        `"${a.name.replace(/"/g, '""')}"`,
        `"${a.type}"`,
        `"${a.category}"`,
        `"${parentAcc ? parentAcc.code : ''}"`,
        `"${a.isBankOrCash ? 'Yes' : 'No'}"`,
        a.openingBalance,
        `"${a.openingType}"`,
        `"${a.status || 'active'}"`,
        `"${(a.description || '').replace(/"/g, '""')}"`
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${company.companyName.replace(/\s+/g, '_')}_Chart_Of_Accounts.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const toggleCategoryCollapse = (catKey: string) => {
    setCollapsedCategories((prev) => ({
      ...prev,
      [catKey]: !prev[catKey],
    }));
  };

  const toggleNodeCollapse = (nodeId: string) => {
    setCollapsedNodes((prev) => ({
      ...prev,
      [nodeId]: !prev[nodeId],
    }));
  };

  return (
    <div className="space-y-5">
      {/* Top Header Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-lg bg-emerald-600 text-white shadow-xs shrink-0">
              <BookMarked className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>Chart of Accounts</span>
                <span className="text-sm font-semibold text-emerald-800 font-bengali">(হিসাব তালিকা)</span>
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Standard double-entry chart of accounts hierarchy with automatic head code generator &amp; liquid funds control.
              </p>
            </div>
          </div>
        </div>

        {/* Top Header Actions */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          {/* View Mode Toggle */}
          <div className="h-9 flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`h-7 px-2.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition ${
                viewMode === 'table'
                  ? 'bg-white text-emerald-800 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>Table View</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('tree')}
              className={`h-7 px-2.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition ${
                viewMode === 'tree'
                  ? 'bg-white text-emerald-800 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FolderTree className="w-3.5 h-3.5 shrink-0" />
              <span>Tree Hierarchy</span>
            </button>
          </div>

          {/* Export CSV */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="h-9 inline-flex items-center gap-1.5 px-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition shadow-2xs whitespace-nowrap shrink-0"
            title="Export full Chart of Accounts to CSV"
          >
            <Download className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          {/* Create Account Button */}
          <button
            type="button"
            onClick={() => handleOpenCreate()}
            className="h-9 inline-flex items-center gap-1.5 px-3.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition shadow-xs active:scale-95 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Create Account Head</span>
          </button>
        </div>
      </div>

      {/* Alert Notice Toast */}
      {alertNotice && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between shadow-2xs animate-fadeIn">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-medium">{alertNotice}</span>
          </div>
          <button 
            onClick={() => setAlertNotice(null)} 
            className="text-slate-400 hover:text-slate-600 p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Heads</span>
            <div className="p-1.5 bg-slate-100 rounded-md text-slate-600">
              <BookMarked className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-xl font-bold text-slate-900 font-mono">{summary.totalAccounts}</span>
            <span className="text-[11px] text-slate-500">Master & Ledgers</span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Liquid Funds</span>
            <div className="p-1.5 bg-emerald-50 rounded-md text-emerald-700">
              <Wallet className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-xl font-bold text-emerald-700 font-mono">{summary.liquidCount}</span>
            <span className="text-[11px] text-emerald-600 font-medium">Cash & Bank</span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Opening (Dr)</span>
            <div className="p-1.5 bg-blue-50 rounded-md text-blue-700">
              <Scale className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-1.5">
            <span className="text-sm font-bold text-slate-900 font-mono">{formatBDT(summary.totalDebit)}</span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Opening (Cr)</span>
            <div className="flex items-center space-x-1">
              {summary.isBalanced ? (
                <span className="inline-flex items-center text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3 mr-1" />
                  Balanced
                </span>
              ) : (
                <span className="inline-flex items-center text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-full border border-amber-200">
                  Diff: {formatBDT(summary.diff)}
                </span>
              )}
            </div>
          </div>
          <div className="mt-1.5">
            <span className="text-sm font-bold text-slate-900 font-mono">{formatBDT(summary.totalCredit)}</span>
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search Controls */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs space-y-3">
        {/* Major Classification Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-semibold transition shrink-0 ${
              activeTab === 'all'
                ? 'bg-slate-900 text-white shadow-2xs font-bold'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Accounts ({accounts.length})
          </button>

          <button
            onClick={() => setActiveTab('asset')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-semibold transition shrink-0 flex items-center space-x-1.5 ${
              activeTab === 'asset'
                ? 'bg-emerald-700 text-white shadow-2xs font-bold'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            <span className="font-mono text-[10px] opacity-80">1000</span>
            <span>Assets (সম্পদ)</span>
            <span className="text-[10px] opacity-80">({accounts.filter((a) => a.type === 'asset').length})</span>
          </button>

          <button
            onClick={() => setActiveTab('liability')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-semibold transition shrink-0 flex items-center space-x-1.5 ${
              activeTab === 'liability'
                ? 'bg-rose-700 text-white shadow-2xs font-bold'
                : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
            }`}
          >
            <span className="font-mono text-[10px] opacity-80">2000</span>
            <span>Liabilities (দায়)</span>
            <span className="text-[10px] opacity-80">({accounts.filter((a) => a.type === 'liability').length})</span>
          </button>

          <button
            onClick={() => setActiveTab('equity')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-semibold transition shrink-0 flex items-center space-x-1.5 ${
              activeTab === 'equity'
                ? 'bg-indigo-700 text-white shadow-2xs font-bold'
                : 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
            }`}
          >
            <span className="font-mono text-[10px] opacity-80">3000</span>
            <span>Equity (মূলধন)</span>
            <span className="text-[10px] opacity-80">({accounts.filter((a) => a.type === 'equity').length})</span>
          </button>

          <button
            onClick={() => setActiveTab('revenue')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-semibold transition shrink-0 flex items-center space-x-1.5 ${
              activeTab === 'revenue'
                ? 'bg-teal-700 text-white shadow-2xs font-bold'
                : 'bg-teal-50 text-teal-800 hover:bg-teal-100'
            }`}
          >
            <span className="font-mono text-[10px] opacity-80">4000</span>
            <span>Revenue (আয়)</span>
            <span className="text-[10px] opacity-80">({accounts.filter((a) => a.type === 'revenue').length})</span>
          </button>

          <button
            onClick={() => setActiveTab('expense')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-semibold transition shrink-0 flex items-center space-x-1.5 ${
              activeTab === 'expense'
                ? 'bg-amber-700 text-white shadow-2xs font-bold'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
            }`}
          >
            <span className="font-mono text-[10px] opacity-80">5000/6000</span>
            <span>Expense (ব্যয়)</span>
            <span className="text-[10px] opacity-80">({accounts.filter((a) => a.type === 'expense').length})</span>
          </button>
        </div>

        {/* Search & Toggle Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2.5 border-t border-slate-100">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Filter by account code, name, description or category..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full text-xs pl-8 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <button
              onClick={() => setOnlyLiquidFunds(!onlyLiquidFunds)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold border flex items-center space-x-1.5 transition ${
                onlyLiquidFunds
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-bold'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Cash & Bank Only</span>
            </button>

            <span className="text-[11px] text-slate-500 font-medium px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg hidden sm:inline whitespace-nowrap">
              Showing {filteredAccounts.length} heads
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Area: Table View vs Tree View */}
      {viewMode === 'table' ? (
        /* TABLE VIEW - The 1st Comprehensive Ledger System */
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-700 font-bold bg-slate-50/80">
                  <th className="py-3 px-3.5 w-24">Code</th>
                  <th className="py-3 px-3.5">Account Head Title / Description</th>
                  <th className="py-3 px-3.5 w-36">Nature</th>
                  <th className="py-3 px-3.5 w-48">Classification</th>
                  <th className="py-3 px-3.5 w-28 text-center">Fund Status</th>
                  <th className="py-3 px-3.5 w-36 text-right">Opening Balance</th>
                  <th className="py-3 px-3.5 w-28 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {hierarchicalAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 bg-white">
                      <Folder className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="font-semibold text-slate-600">No account heads found matching filter</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">Try clearing your search or add a new account.</p>
                      <button
                        onClick={() => handleOpenCreate()}
                        className="mt-3 inline-flex items-center space-x-1 px-3 py-1.5 bg-emerald-700 text-white rounded-lg text-xs font-bold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add New Account</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  hierarchicalAccounts.map(({ account: acc, level }) => {
                    const isParent = hasChildren(acc.id);
                    const childCount = getChildCount(acc.id);
                    const isRoot = !acc.parentId;
                    const typeConfig = TYPE_CONFIG[acc.type as AccountType] || TYPE_CONFIG.asset;

                    return (
                      <tr
                        key={acc.id}
                        className={`transition-colors hover:bg-slate-50/80 ${
                          isRoot
                            ? 'bg-slate-50/40 font-medium'
                            : level > 1
                            ? 'bg-white'
                            : 'bg-white'
                        }`}
                      >
                        {/* 1. Code */}
                        <td className="py-3 px-3.5 align-middle">
                          <span
                            className={`font-mono text-xs font-bold px-2 py-0.5 rounded-md border ${
                              isRoot
                                ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                                : isParent
                                ? 'bg-slate-100 text-slate-800 border-slate-300'
                                : 'bg-slate-50 text-slate-700 border-slate-200'
                            }`}
                          >
                            {acc.code}
                          </span>
                        </td>

                        {/* 2. Account Head Title & Hierarchy Indentation */}
                        <td className="py-3 px-3.5 align-middle">
                          <div 
                            className="flex items-start" 
                            style={{ paddingLeft: `${Math.min(level, 6) * 20}px` }}
                          >
                            {level > 0 && (
                              <CornerDownRight className="w-3.5 h-3.5 text-slate-400 mr-1.5 mt-0.5 shrink-0" />
                            )}
                            <div>
                              <div className="flex items-center space-x-2">
                                <span
                                  className={`text-slate-900 ${
                                    isRoot
                                      ? 'font-extrabold text-xs text-slate-900 tracking-wide'
                                      : isParent
                                      ? 'font-bold text-xs text-slate-800'
                                      : 'font-semibold text-xs text-slate-800'
                                  }`}
                                >
                                  {acc.name}
                                </span>

                                {isParent && (
                                  <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded-full font-medium">
                                    {childCount} sub-head{childCount > 1 ? 's' : ''}
                                  </span>
                                )}

                                {acc.isSystem && (
                                  <span className="text-[9px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded">
                                    SYSTEM
                                  </span>
                                )}
                              </div>

                              {acc.description && (
                                <p className="text-[11px] text-slate-500 mt-0.5 max-w-md truncate">
                                  {acc.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* 3. Nature / Major Type */}
                        <td className="py-3 px-3.5 align-middle">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${typeConfig.badge}`}>
                            {typeConfig.label}
                          </span>
                        </td>

                        {/* 4. Classification */}
                        <td className="py-3 px-3.5 align-middle text-slate-600 font-medium">
                          {CATEGORY_LABELS[acc.category as AccountCategory] || acc.category}
                        </td>

                        {/* 5. Liquid Fund Status */}
                        <td className="py-3 px-3.5 align-middle text-center">
                          {acc.isBankOrCash ? (
                            <span className="inline-flex items-center text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full shadow-2xs">
                              <Wallet className="w-3 h-3 mr-1" />
                              Liquid Fund
                            </span>
                          ) : (
                            <span className="text-slate-300 font-mono text-xs">-</span>
                          )}
                        </td>

                        {/* 6. Opening Balance */}
                        <td className="py-3 px-3.5 align-middle text-right">
                          {Number(acc.openingBalance) > 0 ? (
                            <div className="font-mono">
                              <span className="font-bold text-slate-900">
                                {formatBDT(acc.openingBalance)}
                              </span>{' '}
                              <span
                                className={`text-[10px] font-bold uppercase ${
                                  acc.openingType === 'debit'
                                    ? 'text-blue-600'
                                    : 'text-amber-700'
                                }`}
                              >
                                ({acc.openingType === 'debit' ? 'Dr' : 'Cr'})
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-300 font-mono text-xs">৳ 0.00</span>
                          )}
                        </td>

                        {/* 7. Actions */}
                        <td className="py-3 px-3.5 align-middle text-center">
                          <div className="flex items-center justify-center space-x-1">
                            {/* Add Sub Head Button */}
                            <button
                              onClick={() => handleOpenCreate(acc.id)}
                              className="p-1 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded transition"
                              title={`Add Sub-Head under ${acc.name} (Auto Code)`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>

                            {/* Edit Button */}
                            <button
                              onClick={() => handleOpenEdit(acc)}
                              className="p-1 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded transition"
                              title="Edit Account Head"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete Button */}
                            <button
                              onClick={() => setDeletingAccount(acc)}
                              disabled={acc.isSystem || isParent}
                              className={`p-1 rounded transition ${
                                acc.isSystem || isParent
                                  ? 'text-slate-200 cursor-not-allowed'
                                  : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                              }`}
                              title={
                                acc.isSystem
                                  ? 'System account cannot be deleted'
                                  : isParent
                                  ? 'Account with sub-heads cannot be deleted'
                                  : 'Delete Account'
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
      ) : (
        /* HIERARCHICAL TREE VIEW - Recursive Multi-Layer Category Groups */
        <div className="space-y-4">
          {(() => {
            const hasActiveTreeFilter = Boolean(searchTerm.trim() || onlyLiquidFunds);
            const sortByCode = (a: AccountHead, b: AccountHead) =>
              a.code.localeCompare(b.code, undefined, { numeric: true });

            const visibleTypes = (['asset', 'liability', 'equity', 'revenue', 'expense'] as AccountType[])
              .filter((t) => activeTab === 'all' || activeTab === t);

            const typeSections = visibleTypes.map((t) => {
              const allTypeAccs = accounts.filter((a) => a.type === t);
              const accountMap = new Map(allTypeAccs.map((a) => [a.id, a]));

              let typeAccs = allTypeAccs;
              if (hasActiveTreeFilter) {
                const matchingInType = filteredAccounts.filter((a) => a.type === t);
                const visibleIds = new Set<string>();
                matchingInType.forEach((match) => {
                  let curr: AccountHead | undefined = match;
                  const chainGuard = new Set<string>();
                  while (curr && !chainGuard.has(curr.id)) {
                    chainGuard.add(curr.id);
                    visibleIds.add(curr.id);
                    curr = curr.parentId ? accountMap.get(curr.parentId) : undefined;
                  }
                });
                typeAccs = allTypeAccs.filter((a) => visibleIds.has(a.id));
              }

              const visibleIdSet = new Set(typeAccs.map((a) => a.id));
              const childrenMap = new Map<string, AccountHead[]>();

              typeAccs.forEach((acc) => {
                if (acc.parentId && visibleIdSet.has(acc.parentId)) {
                  const list = childrenMap.get(acc.parentId) || [];
                  list.push(acc);
                  childrenMap.set(acc.parentId, list);
                }
              });
              childrenMap.forEach((list, key) => {
                childrenMap.set(key, [...list].sort(sortByCode));
              });

              const rootAccs = typeAccs
                .filter((a) => !a.parentId || !visibleIdSet.has(a.parentId))
                .sort(sortByCode);

              return { t, typeAccs, rootAccs, childrenMap };
            }).filter((sec) => !hasActiveTreeFilter || sec.typeAccs.length > 0);

            if (typeSections.length === 0) {
              return (
                <div className="bg-white rounded-xl border border-slate-200 shadow-xs py-12 text-center text-slate-400">
                  <Folder className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="font-semibold text-slate-600 text-sm">No account heads found matching filter</p>
                  <p className="text-xs text-slate-400 mt-0.5">Try clearing your search or add a new account.</p>
                </div>
              );
            }

            const renderTreeNode = (
              node: AccountHead,
              depth: number,
              visited: Set<string>,
              childrenMap: Map<string, AccountHead[]>
            ): React.ReactNode => {
              if (visited.has(node.id)) return null;
              const nextVisited = new Set(visited);
              nextVisited.add(node.id);

              const children = childrenMap.get(node.id) || [];
              const nodeHasVisibleChildren = children.length > 0;
              const nodeHasAnyChildren = hasChildren(node.id);
              const isNodeCollapsed = !hasActiveTreeFilter && !!collapsedNodes[node.id];

              if (depth === 0) {
                return (
                  <div
                    key={node.id}
                    className="border border-slate-200 rounded-lg overflow-hidden bg-white"
                  >
                    <div
                      className={`px-3.5 py-2.5 bg-slate-50 flex items-center justify-between gap-2 ${
                        nodeHasVisibleChildren && !isNodeCollapsed ? 'border-b border-slate-200' : ''
                      }`}
                    >
                      <div className="flex items-center space-x-2 min-w-0">
                        {nodeHasVisibleChildren ? (
                          <button
                            type="button"
                            onClick={() => toggleNodeCollapse(node.id)}
                            className="p-0.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 rounded transition shrink-0"
                            title={isNodeCollapsed ? 'Expand sub-heads' : 'Collapse sub-heads'}
                          >
                            {isNodeCollapsed ? (
                              <ChevronRight className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        ) : (
                          <span className="w-5 shrink-0" />
                        )}
                        <span className="font-mono text-xs font-bold bg-slate-900 text-white px-2 py-0.5 rounded shrink-0">
                          {node.code}
                        </span>
                        <span className="font-bold text-xs text-slate-900 truncate">
                          {node.name}
                        </span>
                        {nodeHasVisibleChildren && (
                          <span className="text-[10px] bg-white border border-slate-200 text-slate-600 px-1.5 py-0.2 rounded-full font-semibold shrink-0">
                            {children.length} sub-head{children.length > 1 ? 's' : ''}
                          </span>
                        )}
                        {node.isBankOrCash && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded-full shrink-0">
                            Liquid
                          </span>
                        )}
                        {node.description && (
                          <span className="text-[11px] text-slate-500 hidden lg:inline truncate">
                            — {node.description}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center space-x-3 shrink-0">
                        {Number(node.openingBalance) > 0 && (
                          <div className="font-mono text-xs">
                            <span className="font-bold text-slate-800">
                              {formatBDT(node.openingBalance)}
                            </span>{' '}
                            <span className="text-[10px] font-bold text-slate-500">
                              ({node.openingType.toUpperCase()})
                            </span>
                          </div>
                        )}
                        <div className="flex items-center space-x-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenCreate(node.id)}
                            className="text-xs text-emerald-700 hover:text-emerald-900 font-semibold flex items-center space-x-1 px-1.5 py-0.5 rounded hover:bg-emerald-50 transition"
                            title={`Add Sub-Head under ${node.name}`}
                          >
                            <Plus className="w-3 h-3" />
                            <span>Sub-Head</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(node)}
                            className="text-slate-400 hover:text-slate-700 p-1 rounded hover:bg-slate-200/60 transition"
                            title="Edit Account"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingAccount(node)}
                            disabled={node.isSystem || nodeHasAnyChildren}
                            className={`p-1 rounded transition ${
                              node.isSystem || nodeHasAnyChildren
                                ? 'text-slate-200 cursor-not-allowed'
                                : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                            }`}
                            title={
                              node.isSystem
                                ? 'System account cannot be deleted'
                                : nodeHasAnyChildren
                                ? 'Account with sub-heads cannot be deleted'
                                : 'Delete Account'
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {nodeHasVisibleChildren && !isNodeCollapsed && (
                      <div className="divide-y divide-slate-100">
                        {children.map((child) =>
                          renderTreeNode(child, depth + 1, nextVisited, childrenMap)
                        )}
                      </div>
                    )}
                  </div>
                );
              }

              const indentLevel = Math.min(depth - 1, 6);

              return (
                <div key={node.id}>
                  <div
                    className={`px-3.5 py-2.5 flex items-center justify-between gap-3 transition text-xs ${
                      nodeHasVisibleChildren
                        ? 'bg-slate-50/50 hover:bg-slate-100/70'
                        : 'bg-white hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center min-w-0 flex-1">
                      {/* Multi-layer vertical tree guide connectors */}
                      {indentLevel > 0 && (
                        <div className="flex items-center self-stretch shrink-0" aria-hidden="true">
                          {Array.from({ length: indentLevel }).map((_, idx) => (
                            <span
                              key={idx}
                              className="w-5 self-stretch border-l border-slate-200 ml-2 inline-block"
                            />
                          ))}
                        </div>
                      )}

                      <div className="flex items-center space-x-2 min-w-0">
                        {nodeHasVisibleChildren ? (
                          <button
                            type="button"
                            onClick={() => toggleNodeCollapse(node.id)}
                            className="p-0.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 rounded transition shrink-0"
                            title={isNodeCollapsed ? 'Expand sub-heads' : 'Collapse sub-heads'}
                          >
                            {isNodeCollapsed ? (
                              <ChevronRight className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        ) : (
                          <CornerDownRight className="w-3.5 h-3.5 text-slate-400 ml-1 shrink-0" />
                        )}

                        <span
                          className={`font-mono text-xs font-bold px-1.5 py-0.5 rounded border shrink-0 ${
                            nodeHasVisibleChildren
                              ? 'text-slate-800 bg-slate-200/70 border-slate-300'
                              : 'text-slate-700 bg-slate-100 border-slate-200'
                          }`}
                        >
                          {node.code}
                        </span>

                        <span
                          className={`truncate ${
                            nodeHasVisibleChildren
                              ? 'font-bold text-slate-900'
                              : 'font-semibold text-slate-800'
                          }`}
                        >
                          {node.name}
                        </span>

                        {nodeHasVisibleChildren && (
                          <span className="text-[10px] bg-white border border-slate-200 text-slate-600 px-1.5 py-0.2 rounded-full font-medium shrink-0">
                            {children.length} sub-head{children.length > 1 ? 's' : ''}
                          </span>
                        )}

                        {node.isBankOrCash && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded-full shrink-0">
                            Liquid
                          </span>
                        )}

                        {node.status === 'inactive' && (
                          <span className="text-[10px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded shrink-0">
                            Inactive
                          </span>
                        )}

                        {node.description && (
                          <span className="text-[11px] text-slate-400 hidden xl:inline truncate max-w-xs">
                            — {node.description}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center space-x-4 shrink-0">
                      {Number(node.openingBalance) > 0 && (
                        <div className="font-mono text-xs">
                          <span className="font-bold text-slate-800">
                            {formatBDT(node.openingBalance)}
                          </span>{' '}
                          <span className="text-[10px] font-bold text-slate-500">
                            ({node.openingType.toUpperCase()})
                          </span>
                        </div>
                      )}
                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          onClick={() => handleOpenCreate(node.id)}
                          className="p-1 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 rounded transition"
                          title={`Add Child Sub-Head under ${node.name}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(node)}
                          className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition"
                          title="Edit Account"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingAccount(node)}
                          disabled={node.isSystem || nodeHasAnyChildren}
                          className={`p-1 rounded transition ${
                            node.isSystem || nodeHasAnyChildren
                              ? 'text-slate-200 cursor-not-allowed'
                              : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                          }`}
                          title={
                            node.isSystem
                              ? 'System account cannot be deleted'
                              : nodeHasAnyChildren
                              ? 'Account with sub-heads cannot be deleted'
                              : 'Delete Account'
                          }
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {nodeHasVisibleChildren && !isNodeCollapsed && (
                    <div className="border-t border-slate-100 divide-y divide-slate-100">
                      {children.map((child) =>
                        renderTreeNode(child, depth + 1, nextVisited, childrenMap)
                      )}
                    </div>
                  )}
                </div>
              );
            };

            return typeSections.map(({ t, typeAccs, rootAccs, childrenMap }) => {
              const isCollapsed = !hasActiveTreeFilter && !!collapsedCategories[t];
              const config = TYPE_CONFIG[t];

              return (
                <div
                  key={t}
                  className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden"
                >
                  {/* Category Header */}
                  <div
                    onClick={() => toggleCategoryCollapse(t)}
                    className="px-4 py-3 bg-slate-50/90 border-b border-slate-200 flex items-center justify-between cursor-pointer select-none hover:bg-slate-100 transition"
                  >
                    <div className="flex items-center space-x-2.5">
                      <button type="button" className="text-slate-500 hover:text-slate-800">
                        {isCollapsed ? (
                          <ChevronRight className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                      <Folder className="w-4 h-4 text-emerald-700" />
                      <span className="font-bold text-slate-900 text-sm">{config.label}</span>
                      <span className="font-mono text-xs text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                        Series {config.range}
                      </span>
                    </div>

                    <div className="flex items-center space-x-4">
                      <span className="text-xs text-slate-500 font-medium">
                        {typeAccs.length} account head{typeAccs.length !== 1 ? 's' : ''}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenCreate();
                        }}
                        className="inline-flex items-center space-x-1 px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-md text-xs font-semibold shadow-2xs"
                      >
                        <Plus className="w-3 h-3 text-emerald-700" />
                        <span>Add Head</span>
                      </button>
                    </div>
                  </div>

                  {/* Expanded Tree Content */}
                  {!isCollapsed && (
                    <div className="p-4 space-y-3">
                      {rootAccs.length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-3">
                          No account heads in this category yet.
                        </p>
                      ) : (
                        rootAccs.map((root) =>
                          renderTreeNode(root, 0, new Set<string>(), childrenMap)
                        )
                      )}
                    </div>
                  )}
                </div>
              );
            });
          })()}
        </div>
      )}

      {/* CREATE / EDIT ACCOUNT HEAD MODAL (With Automatic Head Code Generator) */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full p-6 border border-slate-200 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg">
                  <BookMarked className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {editingAccount ? 'Edit Account Head' : 'Create New Account Head'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {editingAccount
                      ? `Updating ledger parameters for ${editingAccount.name}`
                      : 'Define account head classification, parent grouping, and auto-generated head code.'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 my-4 text-xs">
              {/* Parent Head Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Parent Account Group (উপরে মূল হিসাব)
                </label>
                <select
                  value={parentId}
                  onChange={(e) => handleParentChange(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
                >
                  <option value="">(None - Top Level Root Head)</option>
                  {accounts
                    .filter((a) => a.id !== editingAccount?.id)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} - {a.name} ({a.type.toUpperCase()})
                      </option>
                    ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Selecting a parent automatically aligns the major classification and calculates the next sequential code.
                </p>
              </div>

              {/* Head Code with Automatic Generation Button */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <span>Head Code</span>
                    <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleAutoGenerateCode()}
                    className="inline-flex items-center space-x-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[11px] font-bold transition shadow-2xs active:scale-95"
                    title="Calculate next sequential code"
                  >
                    <Zap className="w-3 h-3" />
                    <span>Auto Generate Next Code</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    placeholder="e.g. 1125, 2140"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full text-xs font-mono font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white text-slate-900"
                  />
                </div>

                <div className="flex items-center space-x-1.5 text-[11px] text-slate-500">
                  <Info className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    Auto-suggested sequence for this group:{' '}
                    <strong className="font-mono text-emerald-800">
                      {autoGeneratedSuggestion || code || 'Ready'}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Head Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Account Head Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Eastern Bank PLC Corporate Account, Office Stationary & Supplies"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none text-slate-900 bg-white"
                />
              </div>

              {/* Major Type and Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Major Nature / Type
                  </label>
                  <select
                    value={type}
                    onChange={(e) => handleTypeChange(e.target.value as AccountType)}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-semibold"
                  >
                    <option value="asset">Asset (সম্পদ - 1000 Series)</option>
                    <option value="liability">Liability (দায় - 2000 Series)</option>
                    <option value="equity">Equity (মূলধন - 3000 Series)</option>
                    <option value="revenue">Revenue (আয় - 4000 Series)</option>
                    <option value="expense">Expense (ব্যয় - 5000/6000 Series)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Classification
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as AccountCategory)}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
                  >
                    <option value="current_asset">Current Asset (চলতি সম্পদ)</option>
                    <option value="non_current_asset">Non-Current Asset (স্থায়ী সম্পদ)</option>
                    <option value="current_liability">Current Liability (চলতি দায়)</option>
                    <option value="long_term_liability">Long Term Liability (দীর্ঘমেয়াদী দায়)</option>
                    <option value="capital_equity">Capital Equity (মূলধন ও ইকুইটি)</option>
                    <option value="operating_revenue">Operating Revenue (পরিচালন আয়)</option>
                    <option value="direct_expense">Direct Expense / COGS (বিক্রিত পণ্যের ব্যয়)</option>
                    <option value="administrative_expense">Admin &amp; Operating Expense (প্রশাসনিক ব্যয়)</option>
                    <option value="financial_expense">Financial Expense (আর্থিক ব্যয়)</option>
                  </select>
                </div>
              </div>

              {/* Head Type & Status */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Head Type
                  </label>
                  <select
                    value={headType}
                    onChange={(e) => setHeadType(e.target.value as any)}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-semibold"
                  >
                    <option value="ledger">Ledger (Posting Account - লেনদেন হবে)</option>
                    <option value="general">General (Control / Group - গ্রুপ হেড)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as any)}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-semibold"
                  >
                    <option value="active">Active (সক্রিয়)</option>
                    <option value="inactive">Inactive (নিষ্ক্রিয়)</option>
                  </select>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description / Remarks (বিবরণ)
                </label>
                <input
                  type="text"
                  placeholder="Optional ledger instructions or accounting notes..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                />
              </div>

              {/* Liquid Fund & Opening Balance */}
              <div className="p-3.5 bg-emerald-50/50 rounded-xl border border-emerald-100 space-y-3">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="isCashBankCheckModal"
                    checked={isBankOrCash}
                    onChange={(e) => setIsBankOrCash(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                  />
                  <label htmlFor="isCashBankCheckModal" className="text-xs font-bold text-slate-800 cursor-pointer flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-emerald-700" />
                    <span>This is a Liquid Fund Account (Cash in Hand / Bank / MFS)</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Opening Balance (প্রারম্ভিক জের)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={openingBalance}
                      onChange={(e) => setOpeningBalance(parseFloat(e.target.value) || 0)}
                      className="w-full text-xs font-mono font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Balance Type
                    </label>
                    <select
                      value={openingType}
                      onChange={(e) => setOpeningType(e.target.value as 'debit' | 'credit')}
                      className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white uppercase"
                    >
                      <option value="debit">Debit (Dr - ডেবিট)</option>
                      <option value="credit">Credit (Cr - ক্রেডিট)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Form Validation Error Banner */}
              {formError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center space-x-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Modal Buttons */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                {editingAccount && !editingAccount.isSystem && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      setDeletingAccount(editingAccount);
                    }}
                    className="px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 rounded-lg font-semibold transition"
                  >
                    Delete Account
                  </button>
                )}
                <div className="flex space-x-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition shadow-xs flex items-center space-x-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{editingAccount ? 'Update Account Head' : 'Save Account Head'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deletingAccount && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <div className="flex items-center space-x-3 text-rose-600 mb-3">
              <div className="p-2.5 bg-rose-50 rounded-xl">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Delete Account Head</h3>
                <p className="text-[11px] text-slate-500">Confirm permanent removal from Chart of Accounts</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Are you sure you want to permanently delete account head{' '}
              <strong className="text-slate-900 font-bold">{deletingAccount.name}</strong> (Code:{' '}
              <span className="font-mono font-bold text-slate-900">{deletingAccount.code}</span>)?
            </p>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-[11px] text-slate-600 mb-4 space-y-1">
              <div className="flex justify-between">
                <span>Nature:</span>
                <span className="font-bold text-slate-800 uppercase">{deletingAccount.type}</span>
              </div>
              <div className="flex justify-between">
                <span>Opening Balance:</span>
                <span className="font-mono font-bold text-slate-800">
                  {formatBDT(deletingAccount.openingBalance)} ({deletingAccount.openingType})
                </span>
              </div>
            </div>

            <div className="flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setDeletingAccount(null)}
                className="px-3.5 py-1.5 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-700 shadow-xs transition"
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
