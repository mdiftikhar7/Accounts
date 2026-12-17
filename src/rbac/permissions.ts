export const PERMISSION_DEFINITIONS = [
  {
    key: 'dashboard.view',
    label: 'View Dashboard',
    module: 'Overview',
    description: 'Access executive KPIs, cash & bank balances, and monthly trends.',
  },
  {
    key: 'company.manage',
    label: 'Company Setup & Backups',
    module: 'Configuration',
    description: 'Edit company profile, export/restore JSON backups, and reset workspace data.',
  },
  {
    key: 'fy.manage',
    label: 'Financial Year Setup',
    module: 'Configuration',
    description: 'Create, switch, lock, and roll forward financial years.',
  },
  {
    key: 'coa.view',
    label: 'View Chart of Accounts',
    module: 'Configuration',
    description: 'Inspect general ledger account hierarchy and opening balances.',
  },
  {
    key: 'coa.manage',
    label: 'Manage Chart of Accounts',
    module: 'Configuration',
    description: 'Create, edit, or delete account heads and opening balances.',
  },
  {
    key: 'vouchers.view',
    label: 'View Vouchers',
    module: 'Transactions',
    description: 'Browse and print Journal, Payment, Receipt, and Contra vouchers.',
  },
  {
    key: 'vouchers.create',
    label: 'Create & Edit Vouchers',
    module: 'Transactions',
    description: 'Post, modify, and remove accounting vouchers.',
  },
  {
    key: 'invoicing.view',
    label: 'View Invoices & Bills',
    module: 'Transactions',
    description: 'Inspect and print Mushak 6.3 sales invoices and purchase bills.',
  },
  {
    key: 'invoicing.create',
    label: 'Create & Edit Invoices',
    module: 'Transactions',
    description: 'Issue, record, and update sales invoices and vendor bills.',
  },
  {
    key: 'money_receipt.view',
    label: 'View Money Receipts',
    module: 'Transactions',
    description: 'Inspect and print customer money receipts.',
  },
  {
    key: 'money_receipt.create',
    label: 'Issue Money Receipts',
    module: 'Transactions',
    description: 'Create, update, and settle customer money receipts.',
  },
  {
    key: 'masters.view',
    label: 'View Master Lists',
    module: 'Master Data',
    description: 'View customers, vendors, employees, and bank directories.',
  },
  {
    key: 'masters.manage',
    label: 'Manage Master Lists',
    module: 'Master Data',
    description: 'Add, edit, and remove customers, vendors, employees, and banks.',
  },
  {
    key: 'reports.ledger',
    label: 'Ledger & Sub-Ledger Reports',
    module: 'Reports',
    description: 'View and export General Ledger and Sub-Ledger statements.',
  },
  {
    key: 'reports.statements',
    label: 'Financial Statements',
    module: 'Reports',
    description: 'View and export Trial Balance, Profit & Loss, and Balance Sheet.',
  },
  {
    key: 'reports.reconciliation',
    label: 'Bank Reconciliation & Petty Cash',
    module: 'Reports',
    description: 'Reconcile bank entries, update closing balances, and manage petty cash.',
  },
  {
    key: 'reports.ar_ap',
    label: 'Receivable & Payable Summaries',
    module: 'Reports',
    description: 'View aging and outstanding party summaries.',
  },
  {
    key: 'reports.custom',
    label: 'Custom Report Builder',
    module: 'Reports',
    description: 'Build and export custom financial report layouts.',
  },
  {
    key: 'rbac.manage',
    label: 'User Access & RBAC Control',
    module: 'Administration',
    description: 'Manage users, roles, granular permissions, password resets, and audit logs.',
  },
] as const;

export type PermissionKey = (typeof PERMISSION_DEFINITIONS)[number]['key'];

export const ALL_PERMISSION_KEYS: PermissionKey[] = PERMISSION_DEFINITIONS.map(
  (p) => p.key
);

const PERMISSION_SET = new Set<string>(ALL_PERMISSION_KEYS);

export function isValidPermissionKey(key: string): key is PermissionKey {
  return PERMISSION_SET.has(key);
}

export interface RoleSeedDefinition {
  slug: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: PermissionKey[];
}

export const DEFAULT_SYSTEM_ROLES: RoleSeedDefinition[] = [
  {
    slug: 'super_admin',
    name: 'Super Admin',
    description: 'Full unrestricted administrative, accounting, and security control.',
    isSystem: true,
    permissions: [...ALL_PERMISSION_KEYS],
  },
  {
    slug: 'accountant',
    name: 'Chief Accountant',
    description: 'Full financial accounting, vouchers, invoicing, master records, and reporting.',
    isSystem: true,
    permissions: [
      'dashboard.view',
      'fy.manage',
      'coa.view',
      'coa.manage',
      'vouchers.view',
      'vouchers.create',
      'invoicing.view',
      'invoicing.create',
      'money_receipt.view',
      'money_receipt.create',
      'masters.view',
      'masters.manage',
      'reports.ledger',
      'reports.statements',
      'reports.reconciliation',
      'reports.ar_ap',
      'reports.custom',
    ],
  },
  {
    slug: 'billing_officer',
    name: 'Billing & Cash Officer',
    description: 'Issue invoices, money receipts, operational vouchers, and view party balances.',
    isSystem: true,
    permissions: [
      'dashboard.view',
      'coa.view',
      'vouchers.view',
      'vouchers.create',
      'invoicing.view',
      'invoicing.create',
      'money_receipt.view',
      'money_receipt.create',
      'masters.view',
      'reports.reconciliation',
      'reports.ar_ap',
    ],
  },
  {
    slug: 'auditor',
    name: 'Auditor / Viewer',
    description: 'Strict read-only inspection across ledgers, vouchers, invoices, and statements.',
    isSystem: true,
    permissions: [
      'dashboard.view',
      'coa.view',
      'vouchers.view',
      'invoicing.view',
      'money_receipt.view',
      'masters.view',
      'reports.ledger',
      'reports.statements',
      'reports.ar_ap',
    ],
  },
];

export interface UserPermissionOverrides {
  allow?: PermissionKey[];
  deny?: PermissionKey[];
}

export function resolveEffectivePermissions(
  rolePermissions: readonly string[],
  overrides?: UserPermissionOverrides | null
): PermissionKey[] {
  const effective = new Set<PermissionKey>();
  for (const key of rolePermissions) {
    if (isValidPermissionKey(key)) {
      effective.add(key);
    }
  }
  if (overrides?.allow) {
    for (const key of overrides.allow) {
      if (isValidPermissionKey(key)) {
        effective.add(key);
      }
    }
  }
  if (overrides?.deny) {
    for (const key of overrides.deny) {
      effective.delete(key);
    }
  }
  return ALL_PERMISSION_KEYS.filter((k) => effective.has(k));
}

export function hasAnyPermission(
  userPermissions: readonly string[],
  required: readonly PermissionKey[]
): boolean {
  if (required.length === 0) return true;
  const set = new Set(userPermissions);
  return required.some((perm) => set.has(perm));
}

export function hasPermission(
  userPermissions: readonly string[],
  required: PermissionKey
): boolean {
  return userPermissions.includes(required);
}
