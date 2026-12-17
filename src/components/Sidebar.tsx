import React from 'react';
import { FinTrixLogo } from './FinTrixLogo';
import {
  LayoutDashboard,
  Settings,
  CalendarDays,
  FolderTree,
  FileSpreadsheet,
  Receipt,
  ReceiptText,
  ShoppingCart,
  Landmark,
  Users,
  Truck,
  UserCheck,
  BookOpen,
  Layers,
  Scale,
  TrendingUp,
  FileCheck2,
  Coins,
  ArrowDownLeft,
  ArrowUpRight,
  SlidersHorizontal,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';
import { hasAnyPermission, type PermissionKey } from '../rbac/permissions';

export type NavTab =
  | 'dashboard'
  | 'account_setup'
  | 'fy_setup'
  | 'coa'
  | 'user_access'
  | 'vouchers'
  | 'sales_invoice'
  | 'purchase_invoice'
  | 'money_receipt'
  | 'bank_list'
  | 'customer_list'
  | 'vendor_list'
  | 'employee_list'
  | 'ledger_report'
  | 'sub_ledger_report'
  | 'trial_balance'
  | 'pnl'
  | 'balance_sheet'
  | 'bank_reconciliation'
  | 'petty_cash'
  | 'receivable_summary'
  | 'payable_summary'
  | 'custom_report';

export interface NavItem {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  highlight?: boolean;
  requiredPermissions: PermissionKey[];
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  permissions: readonly PermissionKey[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isOpenMobile,
  onCloseMobile,
  permissions,
}) => {
  const navSections: NavSection[] = [
    {
      title: 'ACCESS CONTROL',
      items: [
        {
          id: 'user_access' as NavTab,
          label: 'User Access & RBAC',
          icon: ShieldCheck,
          requiredPermissions: ['rbac.manage'],
        },
      ],
    },
    {
      title: 'OVERVIEW',
      items: [
        {
          id: 'dashboard' as NavTab,
          label: 'Dashboard',
          icon: LayoutDashboard,
          requiredPermissions: ['dashboard.view'],
        },
      ],
    },
    {
      title: 'CONFIGURATION',
      items: [
        {
          id: 'account_setup' as NavTab,
          label: 'Account Setup',
          icon: Settings,
          requiredPermissions: ['company.manage'],
        },
        {
          id: 'fy_setup' as NavTab,
          label: 'Financial Year Setup',
          icon: CalendarDays,
          requiredPermissions: ['fy.manage'],
        },
        {
          id: 'coa' as NavTab,
          label: 'Chart of Accounts',
          icon: FolderTree,
          requiredPermissions: ['coa.view', 'coa.manage'],
        },
      ],
    },
    {
      title: 'TRANSACTIONS & ENTRIES',
      items: [
        {
          id: 'vouchers' as NavTab,
          label: 'Vouchers (JV/PV/RV/CV)',
          icon: FileSpreadsheet,
          badge: 'Core',
          requiredPermissions: ['vouchers.view', 'vouchers.create'],
        },
        {
          id: 'sales_invoice' as NavTab,
          label: 'Sales Invoice (Mushak)',
          icon: Receipt,
          requiredPermissions: ['invoicing.view', 'invoicing.create'],
        },
        {
          id: 'purchase_invoice' as NavTab,
          label: 'Purchase Invoice / Bill',
          icon: ShoppingCart,
          requiredPermissions: ['invoicing.view', 'invoicing.create'],
        },
        {
          id: 'money_receipt' as NavTab,
          label: 'Money Receipt (MR)',
          icon: ReceiptText,
          badge: 'Official',
          requiredPermissions: ['money_receipt.view', 'money_receipt.create'],
        },
      ],
    },
    {
      title: 'MASTER INPUT LISTS',
      items: [
        {
          id: 'customer_list' as NavTab,
          label: 'Customer Input List',
          icon: Users,
          requiredPermissions: ['masters.view', 'masters.manage'],
        },
        {
          id: 'vendor_list' as NavTab,
          label: 'Vendor Input List',
          icon: Truck,
          requiredPermissions: ['masters.view', 'masters.manage'],
        },
        {
          id: 'employee_list' as NavTab,
          label: 'Employee Entry',
          icon: UserCheck,
          requiredPermissions: ['masters.view', 'masters.manage'],
        },
      ],
    },
    {
      title: 'FINANCIAL REPORTS',
      items: [
        {
          id: 'ledger_report' as NavTab,
          label: 'Ledger Report (General)',
          icon: BookOpen,
          requiredPermissions: ['reports.ledger'],
        },
        {
          id: 'sub_ledger_report' as NavTab,
          label: 'Sub Ledger Report',
          icon: Layers,
          requiredPermissions: ['reports.ledger'],
        },
        {
          id: 'trial_balance' as NavTab,
          label: 'Trial Balance',
          icon: Scale,
          requiredPermissions: ['reports.statements'],
        },
        {
          id: 'pnl' as NavTab,
          label: 'Profit & Loss (P&L)',
          icon: TrendingUp,
          requiredPermissions: ['reports.statements'],
        },
        {
          id: 'balance_sheet' as NavTab,
          label: 'Balance Sheet',
          icon: Scale,
          requiredPermissions: ['reports.statements'],
        },
        {
          id: 'bank_reconciliation' as NavTab,
          label: 'Bank Reconciliation',
          icon: FileCheck2,
          requiredPermissions: ['reports.reconciliation'],
        },
        {
          id: 'petty_cash' as NavTab,
          label: 'Petty Cash Statement',
          icon: Coins,
          requiredPermissions: ['reports.reconciliation'],
        },
        {
          id: 'receivable_summary' as NavTab,
          label: 'Receivable Summary',
          icon: ArrowDownLeft,
          requiredPermissions: ['reports.ar_ap'],
        },
        {
          id: 'payable_summary' as NavTab,
          label: 'Payable Summary',
          icon: ArrowUpRight,
          requiredPermissions: ['reports.ar_ap'],
        },
        {
          id: 'custom_report' as NavTab,
          label: 'Custom Report Builder',
          icon: SlidersHorizontal,
          highlight: true,
          requiredPermissions: ['reports.custom'],
        },
      ],
    },
  ];

  const visibleSections = navSections
    .map((sec) => ({
      ...sec,
      items: sec.items.filter((item) =>
        hasAnyPermission(permissions, item.requiredPermissions)
      ),
    }))
    .filter((sec) => sec.items.length > 0);

  const handleSelect = (tab: NavTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`no-print fixed lg:static top-16 bottom-0 left-0 z-30 w-64 shrink-0 bg-white border-r border-slate-200/90 flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0 ${
          isOpenMobile ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {visibleSections.map((sec, sIdx) => (
            <div key={sIdx}>
              <div className="px-3 mb-1.5 text-[10.5px] font-bold tracking-[0.08em] text-slate-400 uppercase">
                {sec.title}
              </div>
              <ul className="space-y-0.5">
                {sec.items.map((item) => {
                  const isActive = currentTab === item.id;
                  const Icon = item.icon;
                  return (
                    <li key={item.id}>
                      <button
                        onClick={() => handleSelect(item.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 text-[12.5px] rounded-lg transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200/80'
                            : 'text-slate-600 font-medium hover:text-slate-900 hover:bg-slate-50 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate whitespace-nowrap">{item.label}</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Footer info in sidebar with FinTrix Branding */}
        <div className="px-4 py-3.5 border-t border-slate-200/80 bg-slate-50/70 space-y-1.5">
          <FinTrixLogo size="sm" variant="dark" showSubtitle={false} />
          <div className="text-[11px] text-slate-500 font-medium">
            NBR &amp; Bangladesh Bank · FY Jul–Jun · BDT ৳
          </div>
        </div>
      </aside>
    </>
  );
};
