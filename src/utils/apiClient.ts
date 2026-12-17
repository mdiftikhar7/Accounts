import type { PermissionKey, UserPermissionOverrides } from '../rbac/permissions';
import type {
  AccountHead,
  BankBranch,
  BankReconciliationStorageState,
  CompanyProfile,
  Customer,
  Employee,
  FinancialYear,
  MoneyReceipt,
  PettyCashRecord,
  PurchaseInvoice,
  SalesInvoice,
  Vendor,
  Voucher,
} from '../types';

export type WorkspaceDatasetKey =
  | 'financialYears'
  | 'accounts'
  | 'bankBranches'
  | 'customers'
  | 'vendors'
  | 'employees'
  | 'vouchers'
  | 'salesInvoices'
  | 'purchaseInvoices'
  | 'pettyCashRecords'
  | 'moneyReceipts'
  | 'bankReconciliation';

export interface WorkspaceDatasets {
  financialYears?: FinancialYear[];
  accounts?: AccountHead[];
  bankBranches?: BankBranch[];
  customers?: Customer[];
  vendors?: Vendor[];
  employees?: Employee[];
  vouchers?: Voucher[];
  salesInvoices?: SalesInvoice[];
  purchaseInvoices?: PurchaseInvoice[];
  pettyCashRecords?: PettyCashRecord[];
  moneyReceipts?: MoneyReceipt[];
  bankReconciliation?: BankReconciliationStorageState;
}

export interface WorkspaceResponse {
  company: CompanyProfile | null;
  datasets: WorkspaceDatasets;
  isInitialized: boolean;
}

export interface AuthenticatedUserProfile {
  id: number;
  uid: string;
  organizationId: number;
  organizationName: string;
  username: string | null;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  authProvider: string;
  role: string;
  roleId: number | null;
  roleName: string;
  customPermissions: UserPermissionOverrides;
  permissions: PermissionKey[];
  isActive: boolean;
  hasPassword: boolean;
}

export interface RbacUserRecord {
  id: number;
  uid: string;
  username: string | null;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  authProvider: 'local' | 'google' | 'both' | string;
  role: string;
  roleId: number | null;
  roleName: string;
  customPermissions: UserPermissionOverrides;
  effectivePermissions: PermissionKey[];
  isActive: boolean;
  hasPassword: boolean;
  resetRequestedAt: string | null;
  resetRequestNote: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface RbacRoleRecord {
  id: number;
  slug: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: PermissionKey[];
  userCount: number;
}

export interface AuditLogRecord {
  id: number;
  actorName: string;
  action: string;
  targetSummary: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface RbacOverviewResponse {
  users: RbacUserRecord[];
  roles: RbacRoleRecord[];
  auditLogs: AuditLogRecord[];
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestPublic<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, { ...options, headers });
  if (!response.ok) {
    let message = 'Request failed. Please try again.';
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody?.error) message = errBody.error;
    } catch {
      // ignore non-JSON body
    }
    throw new ApiError(message, response.status);
  }
  return (await response.json()) as T;
}

async function requestWithToken<T>(
  token: string,
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = 'Request failed. Please try again.';
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody?.error) {
        message = errBody.error;
      }
    } catch {
      // ignore non-JSON body
    }
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export const authApi = {
  getSetupStatus: (): Promise<{ hasUsers: boolean; hasLocalUsers: boolean }> =>
    requestPublic('/api/auth/setup-status'),

  bootstrapAdmin: (payload: {
    username: string;
    email: string;
    password: string;
    displayName?: string;
  }): Promise<{ token: string; user: AuthenticatedUserProfile }> =>
    requestPublic('/api/auth/bootstrap-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: {
    identifier: string;
    password: string;
  }): Promise<{ token: string; user: AuthenticatedUserProfile }> =>
    requestPublic('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  forgotPassword: (payload: {
    identifier: string;
    note?: string;
  }): Promise<{ ok: boolean; message: string }> =>
    requestPublic('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: (token: string): Promise<AuthenticatedUserProfile> =>
    requestWithToken<AuthenticatedUserProfile>(token, '/api/me'),

  changeOwnPassword: (
    token: string,
    payload: {
      currentPassword?: string;
      newPassword: string;
      username?: string;
    }
  ): Promise<{ ok: boolean; user: AuthenticatedUserProfile }> =>
    requestWithToken(token, '/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const workspaceApi = {
  fetchWorkspace: (token: string): Promise<WorkspaceResponse> =>
    requestWithToken<WorkspaceResponse>(token, '/api/workspace'),

  bootstrapWorkspace: (
    token: string,
    payload: { company?: CompanyProfile; datasets: WorkspaceDatasets }
  ): Promise<{ ok: boolean }> =>
    requestWithToken<{ ok: boolean }>(token, '/api/workspace/bootstrap', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  saveCompany: (token: string, company: CompanyProfile): Promise<{ ok: boolean }> =>
    requestWithToken<{ ok: boolean }>(token, '/api/workspace/company', {
      method: 'PUT',
      body: JSON.stringify(company),
    }),

  saveDataset: <K extends WorkspaceDatasetKey>(
    token: string,
    key: K,
    payload: WorkspaceDatasets[K]
  ): Promise<{ ok: boolean }> =>
    requestWithToken<{ ok: boolean }>(token, `/api/workspace/datasets/${key}`, {
      method: 'PUT',
      body: JSON.stringify({ payload }),
    }),
};

export const rbacApi = {
  getOverview: (token: string): Promise<RbacOverviewResponse> =>
    requestWithToken<RbacOverviewResponse>(token, '/api/rbac/overview'),

  createUser: (
    token: string,
    payload: {
      displayName: string;
      username?: string;
      email: string;
      password?: string;
      authProvider: 'local' | 'google' | 'both';
      roleId: number;
      isActive?: boolean;
    }
  ): Promise<{ ok: boolean }> =>
    requestWithToken(token, '/api/rbac/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateUser: (
    token: string,
    userId: number,
    payload: {
      displayName?: string;
      username?: string | null;
      email?: string;
      authProvider?: 'local' | 'google' | 'both';
      roleId?: number;
      customPermissions?: UserPermissionOverrides;
      isActive?: boolean;
    }
  ): Promise<{ ok: boolean }> =>
    requestWithToken(token, `/api/rbac/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  resetUserPassword: (
    token: string,
    userId: number,
    payload: { newPassword: string; username?: string }
  ): Promise<{ ok: boolean }> =>
    requestWithToken(token, `/api/rbac/users/${userId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteUser: (token: string, userId: number): Promise<{ ok: boolean }> =>
    requestWithToken(token, `/api/rbac/users/${userId}`, {
      method: 'DELETE',
    }),

  createRole: (
    token: string,
    payload: { name: string; description?: string; permissions: PermissionKey[] }
  ): Promise<{ ok: boolean }> =>
    requestWithToken(token, '/api/rbac/roles', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRole: (
    token: string,
    roleId: number,
    payload: { name?: string; description?: string; permissions: PermissionKey[] }
  ): Promise<{ ok: boolean }> =>
    requestWithToken(token, `/api/rbac/roles/${roleId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteRole: (token: string, roleId: number): Promise<{ ok: boolean }> =>
    requestWithToken(token, `/api/rbac/roles/${roleId}`, {
      method: 'DELETE',
    }),
};
