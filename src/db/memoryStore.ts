import crypto from 'node:crypto';
import { hashPassword, verifyPassword } from '../lib/security.ts';
import {
  DEFAULT_SYSTEM_ROLES,
  isValidPermissionKey,
  resolveEffectivePermissions,
  type PermissionKey,
  type UserPermissionOverrides,
} from '../rbac/permissions.ts';
import { AuthAccessError } from './errors.ts';
import type { DbUser } from './users.ts';
import type { DatasetKey, WorkspacePayload } from './workspace.ts';
import { isDatasetKey } from './workspace.ts';
import type { AuditLogView, RbacRoleView, RbacUserView } from './rbac.ts';

interface MemOrganization {
  id: number;
  name: string;
  ownerUid: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MemRole {
  id: number;
  organizationId: number;
  slug: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: string[];
  createdAt: Date;
  updatedAt: Date;
}

interface MemUser {
  id: number;
  uid: string;
  organizationId: number | null;
  username: string | null;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  passwordHash: string | null;
  authProvider: string;
  role: string;
  roleId: number | null;
  customPermissions: UserPermissionOverrides;
  isActive: boolean;
  tokenVersion: number;
  resetRequestedAt: Date | null;
  resetRequestNote: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MemCompanyProfile {
  id: number;
  userId: number;
  organizationId: number;
  companyName: string;
  legalName: string | null;
  binNumber: string | null;
  tinNumber: string | null;
  currency: string;
  profileData: Record<string, unknown>;
  updatedAt: Date;
}

interface MemDataset {
  id: number;
  userId: number;
  organizationId: number;
  datasetKey: DatasetKey;
  payload: unknown;
  updatedAt: Date;
}

interface MemAuditLog {
  id: number;
  organizationId: number;
  actorUserId: number | null;
  actorName: string;
  action: string;
  targetSummary: string;
  details: Record<string, unknown>;
  createdAt: Date;
}

interface MemoryStoreState {
  nextOrgId: number;
  nextRoleId: number;
  nextUserId: number;
  nextCompanyId: number;
  nextDatasetId: number;
  nextAuditId: number;
  organizations: MemOrganization[];
  roles: MemRole[];
  users: MemUser[];
  companyProfiles: MemCompanyProfile[];
  datasets: MemDataset[];
  auditLogs: MemAuditLog[];
}

declare global {
  var _fintrixMemoryStore: MemoryStoreState | undefined;
}

function getStore(): MemoryStoreState {
  if (!global._fintrixMemoryStore) {
    global._fintrixMemoryStore = {
      nextOrgId: 1,
      nextRoleId: 1,
      nextUserId: 1,
      nextCompanyId: 1,
      nextDatasetId: 1,
      nextAuditId: 1,
      organizations: [],
      roles: [],
      users: [],
      companyProfiles: [],
      datasets: [],
      auditLogs: [],
    };
  }
  return global._fintrixMemoryStore;
}

function cleanPermissions(raw: unknown): PermissionKey[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<PermissionKey>();
  for (const item of raw) {
    if (typeof item === 'string' && isValidPermissionKey(item)) {
      unique.add(item);
    }
  }
  return Array.from(unique);
}

function cleanOverrides(raw: unknown): UserPermissionOverrides {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as { allow?: unknown; deny?: unknown };
  const allow = cleanPermissions(obj.allow);
  const denySet = new Set(cleanPermissions(obj.deny));
  const cleanAllow = allow.filter((k) => !denySet.has(k));
  return {
    ...(cleanAllow.length > 0 ? { allow: cleanAllow } : {}),
    ...(denySet.size > 0 ? { deny: Array.from(denySet) } : {}),
  };
}

function ensureOrganizationForFirstOwner(userRow: MemUser): MemUser {
  if (userRow.organizationId) {
    return userRow;
  }

  const store = getStore();
  let org = store.organizations[0];
  if (!org) {
    const now = new Date();
    org = {
      id: store.nextOrgId++,
      name: 'FinTrix BD Workspace',
      ownerUid: userRow.uid,
      createdAt: now,
      updatedAt: now,
    };
    store.organizations.push(org);

    for (const seedRole of DEFAULT_SYSTEM_ROLES) {
      store.roles.push({
        id: store.nextRoleId++,
        organizationId: org.id,
        slug: seedRole.slug,
        name: seedRole.name,
        description: seedRole.description,
        isSystem: seedRole.isSystem,
        permissions: [...seedRole.permissions],
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  const normalizedRoleSlug =
    !userRow.role || userRow.role === 'admin' || userRow.role === 'owner'
      ? 'super_admin'
      : userRow.role;

  const matchingRole = store.roles.find(
    (r) => r.organizationId === org.id && r.slug === normalizedRoleSlug
  );

  userRow.organizationId = org.id;
  userRow.role = matchingRole?.slug ?? normalizedRoleSlug;
  userRow.roleId = matchingRole?.id ?? userRow.roleId;
  userRow.updatedAt = new Date();
  return userRow;
}

function buildDbUser(rawUser: MemUser): DbUser {
  const store = getStore();
  const userRow = ensureOrganizationForFirstOwner(rawUser);
  const orgId = userRow.organizationId!;
  const orgRow = store.organizations.find((o) => o.id === orgId);

  const normalizedRoleSlug =
    userRow.role === 'admin' || userRow.role === 'owner' || orgRow?.ownerUid === userRow.uid
      ? userRow.role === 'admin' || userRow.role === 'owner' || !userRow.roleId
        ? 'super_admin'
        : userRow.role
      : userRow.role;

  const roleRow =
    (userRow.roleId ? store.roles.find((r) => r.id === userRow.roleId) : undefined) ??
    store.roles.find((r) => r.organizationId === orgId && r.slug === normalizedRoleSlug);

  const fallbackSeed =
    DEFAULT_SYSTEM_ROLES.find((r) => r.slug === normalizedRoleSlug) ??
    DEFAULT_SYSTEM_ROLES[DEFAULT_SYSTEM_ROLES.length - 1];

  const basePermissions = roleRow?.permissions ?? fallbackSeed.permissions;
  const overrides = (userRow.customPermissions || {}) as UserPermissionOverrides;
  const effectivePermissions = resolveEffectivePermissions(basePermissions, overrides);

  return {
    id: userRow.id,
    uid: userRow.uid,
    organizationId: orgId,
    organizationName: orgRow?.name ?? 'FinTrix BD Workspace',
    username: userRow.username,
    email: userRow.email,
    displayName: userRow.displayName,
    photoUrl: userRow.photoUrl,
    authProvider: userRow.authProvider,
    role: roleRow?.slug ?? userRow.role,
    roleId: roleRow?.id ?? userRow.roleId ?? null,
    roleName: roleRow?.name ?? fallbackSeed.name,
    customPermissions: {
      allow: (overrides.allow || []) as PermissionKey[],
      deny: (overrides.deny || []) as PermissionKey[],
    },
    permissions: effectivePermissions,
    isActive: userRow.isActive,
    tokenVersion: userRow.tokenVersion,
    hasPassword: Boolean(userRow.passwordHash),
  };
}

export const memoryAuthDb = {
  async getAuthSetupStatus(): Promise<{ hasUsers: boolean; hasLocalUsers: boolean }> {
    const store = getStore();
    return {
      hasUsers: store.users.length > 0,
      hasLocalUsers: store.users.some((u) => Boolean(u.passwordHash)),
    };
  },

  async createInitialLocalAdmin(input: {
    username: string;
    email: string;
    password: string;
    displayName?: string;
  }): Promise<DbUser> {
    const store = getStore();
    if (store.users.length > 0) {
      throw new AuthAccessError(
        'Initial administrator has already been configured. Please sign in or contact your workspace admin.',
        409
      );
    }

    const normalizedUsername = input.username.trim().toLowerCase();
    const normalizedEmail = input.email.trim().toLowerCase();
    const passwordHash = await hashPassword(input.password);
    const localUid = `local:${crypto.randomUUID()}`;
    const now = new Date();

    const org: MemOrganization = {
      id: store.nextOrgId++,
      name: 'FinTrix BD Workspace',
      ownerUid: localUid,
      createdAt: now,
      updatedAt: now,
    };
    store.organizations.push(org);

    let superAdminRoleId: number | null = null;
    for (const seedRole of DEFAULT_SYSTEM_ROLES) {
      const roleRow: MemRole = {
        id: store.nextRoleId++,
        organizationId: org.id,
        slug: seedRole.slug,
        name: seedRole.name,
        description: seedRole.description,
        isSystem: seedRole.isSystem,
        permissions: [...seedRole.permissions],
        createdAt: now,
        updatedAt: now,
      };
      store.roles.push(roleRow);
      if (seedRole.slug === 'super_admin') {
        superAdminRoleId = roleRow.id;
      }
    }

    const insertedUser: MemUser = {
      id: store.nextUserId++,
      uid: localUid,
      organizationId: org.id,
      username: normalizedUsername,
      email: normalizedEmail,
      displayName: input.displayName?.trim() || normalizedUsername,
      photoUrl: null,
      passwordHash,
      authProvider: 'both',
      role: 'super_admin',
      roleId: superAdminRoleId,
      customPermissions: {},
      isActive: true,
      tokenVersion: 1,
      resetRequestedAt: null,
      resetRequestNote: null,
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
    };
    store.users.push(insertedUser);

    store.auditLogs.push({
      id: store.nextAuditId++,
      organizationId: org.id,
      actorUserId: insertedUser.id,
      actorName: insertedUser.displayName || normalizedUsername,
      action: 'INITIAL_ADMIN_CREATED',
      targetSummary: `${normalizedUsername} (${normalizedEmail})`,
      details: { role: 'super_admin' },
      createdAt: now,
    });

    return buildDbUser(insertedUser);
  },

  async authenticateWithGoogle(
    uid: string,
    email: string,
    displayName?: string | null,
    photoUrl?: string | null
  ): Promise<DbUser> {
    const store = getStore();
    const normalizedEmail = email.trim().toLowerCase();
    const now = new Date();

    const byUid = store.users.find((u) => u.uid === uid);
    if (byUid) {
      if (!byUid.isActive) {
        throw new AuthAccessError('Your account has been deactivated by an administrator.', 403);
      }
      byUid.email = normalizedEmail || byUid.email;
      byUid.displayName = displayName ?? byUid.displayName;
      byUid.photoUrl = photoUrl ?? byUid.photoUrl;
      byUid.lastLoginAt = now;
      byUid.updatedAt = now;
      return buildDbUser(byUid);
    }

    if (normalizedEmail) {
      const byEmail = store.users.find((u) => u.email.toLowerCase() === normalizedEmail);
      if (byEmail) {
        if (!byEmail.isActive) {
          throw new AuthAccessError('Your account has been deactivated by an administrator.', 403);
        }
        if (byEmail.authProvider === 'local') {
          throw new AuthAccessError(
            'This account is configured for Username & Password login only. Ask an administrator to enable Gmail sign-in.',
            403
          );
        }
        if (byEmail.uid.startsWith('local:') || byEmail.uid.startsWith('invited:')) {
          byEmail.uid = uid;
        }
        byEmail.displayName = byEmail.displayName || displayName || null;
        byEmail.photoUrl = photoUrl ?? byEmail.photoUrl;
        byEmail.authProvider = byEmail.passwordHash ? 'both' : 'google';
        byEmail.lastLoginAt = now;
        byEmail.updatedAt = now;
        return buildDbUser(byEmail);
      }
    }

    if (store.users.length > 0) {
      throw new AuthAccessError(
        'Access denied: your Gmail address is not registered in this workspace. Ask your Administrator to add your account in User Access & Control.',
        403
      );
    }

    const created: MemUser = {
      id: store.nextUserId++,
      uid,
      organizationId: null,
      username: null,
      email: normalizedEmail,
      displayName: displayName ?? null,
      photoUrl: photoUrl ?? null,
      passwordHash: null,
      authProvider: 'google',
      role: 'super_admin',
      roleId: null,
      customPermissions: {},
      isActive: true,
      tokenVersion: 1,
      resetRequestedAt: null,
      resetRequestNote: null,
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
    };
    store.users.push(created);
    return buildDbUser(created);
  },

  async authenticateWithCredentials(identifier: string, password: string): Promise<DbUser> {
    const normalized = identifier.trim().toLowerCase();
    if (!normalized || !password) {
      throw new AuthAccessError('Username/email and password are required.', 400);
    }

    const store = getStore();
    const matched = store.users.find(
      (u) =>
        u.username?.toLowerCase() === normalized || u.email.toLowerCase() === normalized
    );

    if (!matched || !matched.passwordHash) {
      throw new AuthAccessError('Invalid username/email or password.', 401);
    }

    if (matched.authProvider === 'google') {
      throw new AuthAccessError(
        'This account signs in via Gmail. Please click Login with Gmail.',
        401
      );
    }

    const valid = await verifyPassword(password, matched.passwordHash);
    if (!valid) {
      throw new AuthAccessError('Invalid username/email or password.', 401);
    }

    if (!matched.isActive) {
      throw new AuthAccessError('Your account has been suspended by an administrator.', 403);
    }

    matched.lastLoginAt = new Date();
    matched.updatedAt = new Date();
    return buildDbUser(matched);
  },

  async getUserForCustomToken(
    userId: number,
    expectedTokenVersion: number
  ): Promise<DbUser | null> {
    const store = getStore();
    const row = store.users.find((u) => u.id === userId);
    if (!row || !row.isActive || row.tokenVersion !== expectedTokenVersion) {
      return null;
    }
    return buildDbUser(row);
  },

  async requestPasswordReset(identifier: string, note?: string): Promise<void> {
    const normalized = identifier.trim().toLowerCase();
    if (!normalized) return;

    const store = getStore();
    const matched = store.users.find(
      (u) =>
        u.username?.toLowerCase() === normalized || u.email.toLowerCase() === normalized
    );
    if (!matched || !matched.isActive) return;

    const cleanNote =
      note?.trim().slice(0, 300) || 'Requested via Forgot Password on login screen.';
    const now = new Date();
    matched.resetRequestedAt = now;
    matched.resetRequestNote = cleanNote;
    matched.updatedAt = now;

    if (matched.organizationId) {
      store.auditLogs.push({
        id: store.nextAuditId++,
        organizationId: matched.organizationId,
        actorUserId: matched.id,
        actorName: matched.displayName || matched.username || matched.email,
        action: 'PASSWORD_RESET_REQUESTED',
        targetSummary: matched.username || matched.email,
        details: { note: cleanNote },
        createdAt: now,
      });
    }
  },

  async changeOwnPassword(
    userId: number,
    currentPassword: string | undefined,
    newPassword: string,
    newUsername?: string
  ): Promise<DbUser> {
    const store = getStore();
    const userRow = store.users.find((u) => u.id === userId);
    if (!userRow) {
      throw new AuthAccessError('User account not found.', 404);
    }

    if (userRow.passwordHash) {
      const valid = await verifyPassword(currentPassword || '', userRow.passwordHash);
      if (!valid) {
        throw new AuthAccessError('Current password is incorrect.', 400);
      }
    }

    if (newUsername !== undefined && newUsername.trim()) {
      const candidate = newUsername.trim().toLowerCase();
      const conflict = store.users.find(
        (u) => u.id !== userId && u.username?.toLowerCase() === candidate
      );
      if (conflict) {
        throw new AuthAccessError('That username is already taken.', 409);
      }
      userRow.username = candidate;
    }

    userRow.passwordHash = await hashPassword(newPassword);
    if (userRow.authProvider === 'google') {
      userRow.authProvider = 'both';
    }
    userRow.resetRequestedAt = null;
    userRow.resetRequestNote = null;
    userRow.updatedAt = new Date();

    if (userRow.organizationId) {
      store.auditLogs.push({
        id: store.nextAuditId++,
        organizationId: userRow.organizationId,
        actorUserId: userRow.id,
        actorName: userRow.displayName || userRow.username || userRow.email,
        action: 'SELF_PASSWORD_UPDATED',
        targetSummary: userRow.username || userRow.email,
        details: {},
        createdAt: new Date(),
      });
    }

    return buildDbUser(userRow);
  },
};

export const memoryWorkspaceDb = {
  async getWorkspaceData(organizationId: number): Promise<WorkspacePayload> {
    const store = getStore();
    const companyRow = store.companyProfiles.find((c) => c.organizationId === organizationId);
    const datasetRows = store.datasets.filter((d) => d.organizationId === organizationId);

    const datasets: Partial<Record<DatasetKey, unknown>> = {};
    for (const row of datasetRows) {
      datasets[row.datasetKey] = row.payload;
    }

    const company = companyRow?.profileData ?? null;
    const isInitialized = Boolean(company) || Object.keys(datasets).length > 0;
    return { company, datasets, isInitialized };
  },

  async saveCompanyProfile(
    organizationId: number,
    actorUserId: number,
    profileData: Record<string, unknown>
  ): Promise<void> {
    const store = getStore();
    const companyName =
      typeof profileData.companyName === 'string' && profileData.companyName.trim()
        ? profileData.companyName.trim()
        : 'Untitled Company';
    const legalName = typeof profileData.legalName === 'string' ? profileData.legalName : null;
    const binNumber = typeof profileData.binNumber === 'string' ? profileData.binNumber : null;
    const tinNumber = typeof profileData.tinNumber === 'string' ? profileData.tinNumber : null;
    const currency =
      typeof profileData.currency === 'string' && profileData.currency.trim()
        ? profileData.currency.trim()
        : 'BDT';

    const existing = store.companyProfiles.find((c) => c.organizationId === organizationId);
    if (existing) {
      existing.companyName = companyName;
      existing.legalName = legalName;
      existing.binNumber = binNumber;
      existing.tinNumber = tinNumber;
      existing.currency = currency;
      existing.profileData = profileData;
      existing.updatedAt = new Date();
    } else {
      store.companyProfiles.push({
        id: store.nextCompanyId++,
        userId: actorUserId,
        organizationId,
        companyName,
        legalName,
        binNumber,
        tinNumber,
        currency,
        profileData,
        updatedAt: new Date(),
      });
    }
  },

  async saveDataset(
    organizationId: number,
    actorUserId: number,
    datasetKey: DatasetKey,
    payload: unknown
  ): Promise<void> {
    const store = getStore();
    const existing = store.datasets.find(
      (d) => d.organizationId === organizationId && d.datasetKey === datasetKey
    );
    if (existing) {
      existing.payload = payload;
      existing.updatedAt = new Date();
    } else {
      store.datasets.push({
        id: store.nextDatasetId++,
        userId: actorUserId,
        organizationId,
        datasetKey,
        payload,
        updatedAt: new Date(),
      });
    }
  },

  async saveAllWorkspace(
    organizationId: number,
    actorUserId: number,
    data: {
      company?: Record<string, unknown>;
      datasets?: Partial<Record<DatasetKey, unknown>>;
    }
  ): Promise<void> {
    if (data.company) {
      await memoryWorkspaceDb.saveCompanyProfile(organizationId, actorUserId, data.company);
    }
    if (data.datasets) {
      for (const [key, payload] of Object.entries(data.datasets)) {
        if (!isDatasetKey(key) || payload === undefined) continue;
        await memoryWorkspaceDb.saveDataset(organizationId, actorUserId, key, payload);
      }
    }
  },

  async deleteDataset(organizationId: number, datasetKey: DatasetKey): Promise<void> {
    const store = getStore();
    store.datasets = store.datasets.filter(
      (d) => !(d.organizationId === organizationId && d.datasetKey === datasetKey)
    );
  },
};

export const memoryRbacDb = {
  async getRbacOverview(organizationId: number): Promise<{
    users: RbacUserView[];
    roles: RbacRoleView[];
    auditLogs: AuditLogView[];
  }> {
    const store = getStore();
    const roleRows = store.roles
      .filter((r) => r.organizationId === organizationId)
      .sort((a, b) => a.id - b.id);
    const userRows = store.users
      .filter((u) => u.organizationId === organizationId)
      .sort((a, b) => a.id - b.id);
    const logRows = store.auditLogs
      .filter((l) => l.organizationId === organizationId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 80);

    const roleMapById = new Map(roleRows.map((r) => [r.id, r]));
    const roleMapBySlug = new Map(roleRows.map((r) => [r.slug, r]));
    const userCountByRoleId = new Map<number, number>();

    const userViews: RbacUserView[] = userRows.map((u) => {
      const assignedRole =
        (u.roleId ? roleMapById.get(u.roleId) : undefined) ?? roleMapBySlug.get(u.role);
      if (assignedRole) {
        userCountByRoleId.set(
          assignedRole.id,
          (userCountByRoleId.get(assignedRole.id) || 0) + 1
        );
      }
      const overrides = cleanOverrides(u.customPermissions);
      const effectivePermissions = resolveEffectivePermissions(
        assignedRole?.permissions || [],
        overrides
      );

      return {
        id: u.id,
        uid: u.uid,
        username: u.username,
        email: u.email,
        displayName: u.displayName,
        photoUrl: u.photoUrl,
        authProvider: u.authProvider,
        role: assignedRole?.slug ?? u.role,
        roleId: assignedRole?.id ?? u.roleId ?? null,
        roleName: assignedRole?.name ?? u.role,
        customPermissions: overrides,
        effectivePermissions,
        isActive: u.isActive,
        hasPassword: Boolean(u.passwordHash),
        resetRequestedAt: u.resetRequestedAt ? u.resetRequestedAt.toISOString() : null,
        resetRequestNote: u.resetRequestNote ?? null,
        lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
        createdAt: u.createdAt.toISOString(),
      };
    });

    const roleViews: RbacRoleView[] = roleRows.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: r.description,
      isSystem: r.isSystem,
      permissions: cleanPermissions(r.permissions),
      userCount: userCountByRoleId.get(r.id) || 0,
    }));

    const auditViews: AuditLogView[] = logRows.map((l) => ({
      id: l.id,
      actorName: l.actorName,
      action: l.action,
      targetSummary: l.targetSummary,
      details: l.details || {},
      createdAt: l.createdAt.toISOString(),
    }));

    return { users: userViews, roles: roleViews, auditLogs: auditViews };
  },

  async createOrgUser(
    actor: DbUser,
    input: {
      displayName: string;
      username?: string;
      email: string;
      password?: string;
      authProvider: 'local' | 'google' | 'both';
      roleId: number;
      isActive?: boolean;
    }
  ): Promise<void> {
    const store = getStore();
    const email = input.email.trim().toLowerCase();
    const username = input.username?.trim().toLowerCase() || null;
    const displayName = input.displayName.trim() || username || email;

    if (!email) {
      throw new AuthAccessError('Email address is required.', 400);
    }
    if ((input.authProvider === 'local' || input.authProvider === 'both') && !username) {
      throw new AuthAccessError('Username is required for Username & Password login.', 400);
    }
    if (
      (input.authProvider === 'local' || input.authProvider === 'both') &&
      (!input.password || input.password.length < 6)
    ) {
      throw new AuthAccessError('Initial password must be at least 6 characters.', 400);
    }

    const targetRole = store.roles.find(
      (r) => r.id === input.roleId && r.organizationId === actor.organizationId
    );
    if (!targetRole) {
      throw new AuthAccessError('Selected role does not exist.', 400);
    }

    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      throw new AuthAccessError('A user with this email already exists.', 409);
    }
    if (username && store.users.some((u) => u.username?.toLowerCase() === username)) {
      throw new AuthAccessError('That username is already taken.', 409);
    }

    const passwordHash =
      input.password && input.authProvider !== 'google'
        ? await hashPassword(input.password)
        : null;
    const uid =
      input.authProvider === 'google'
        ? `invited:${crypto.randomUUID()}`
        : `local:${crypto.randomUUID()}`;
    const now = new Date();

    store.users.push({
      id: store.nextUserId++,
      uid,
      organizationId: actor.organizationId,
      username,
      email,
      displayName,
      photoUrl: null,
      passwordHash,
      authProvider: input.authProvider,
      role: targetRole.slug,
      roleId: targetRole.id,
      customPermissions: {},
      isActive: input.isActive !== false,
      tokenVersion: 1,
      resetRequestedAt: null,
      resetRequestNote: null,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    });

    store.auditLogs.push({
      id: store.nextAuditId++,
      organizationId: actor.organizationId,
      actorUserId: actor.id,
      actorName: actor.displayName || actor.username || actor.email,
      action: 'USER_CREATED',
      targetSummary: `${displayName} (${email})`,
      details: {
        role: targetRole.name,
        authProvider: input.authProvider,
        username,
      },
      createdAt: now,
    });
  },

  async updateOrgUser(
    actor: DbUser,
    targetUserId: number,
    input: {
      displayName?: string;
      username?: string | null;
      email?: string;
      authProvider?: 'local' | 'google' | 'both';
      roleId?: number;
      customPermissions?: UserPermissionOverrides;
      isActive?: boolean;
    }
  ): Promise<void> {
    const store = getStore();
    const target = store.users.find(
      (u) => u.id === targetUserId && u.organizationId === actor.organizationId
    );
    if (!target) {
      throw new AuthAccessError('Target user not found.', 404);
    }

    let nextRoleSlug = target.role;
    let nextRoleId = target.roleId;

    if (input.roleId !== undefined) {
      const roleRow = store.roles.find(
        (r) => r.id === input.roleId && r.organizationId === actor.organizationId
      );
      if (!roleRow) {
        throw new AuthAccessError('Selected role not found.', 400);
      }
      nextRoleSlug = roleRow.slug;
      nextRoleId = roleRow.id;
    }

    const nextActive = input.isActive !== undefined ? input.isActive : target.isActive;
    if (target.id === actor.id && !nextActive) {
      throw new AuthAccessError('You cannot suspend your own active account.', 400);
    }

    if (target.role === 'super_admin' && (nextRoleSlug !== 'super_admin' || !nextActive)) {
      const activeAdmins = store.users.filter(
        (u) =>
          u.organizationId === actor.organizationId &&
          u.role === 'super_admin' &&
          u.isActive
      );
      if (activeAdmins.length <= 1 && activeAdmins.some((a) => a.id === target.id)) {
        throw new AuthAccessError(
          'At least one active Super Admin must remain in the workspace.',
          400
        );
      }
    }

    let nextEmail = target.email;
    if (input.email !== undefined) {
      const cleanEmail = input.email.trim().toLowerCase();
      if (!cleanEmail) {
        throw new AuthAccessError('Email cannot be empty.', 400);
      }
      if (store.users.some((u) => u.id !== target.id && u.email.toLowerCase() === cleanEmail)) {
        throw new AuthAccessError('Another user already uses that email.', 409);
      }
      nextEmail = cleanEmail;
    }

    let nextUsername = target.username;
    if (input.username !== undefined) {
      const cleanUsername = input.username ? input.username.trim().toLowerCase() : null;
      if (
        cleanUsername &&
        store.users.some(
          (u) => u.id !== target.id && u.username?.toLowerCase() === cleanUsername
        )
      ) {
        throw new AuthAccessError('Another user already uses that username.', 409);
      }
      nextUsername = cleanUsername;
    }

    const nextProvider = input.authProvider ?? target.authProvider;
    const nextOverrides =
      input.customPermissions !== undefined
        ? cleanOverrides(input.customPermissions)
        : target.customPermissions;
    const shouldRevoke = !nextActive && target.isActive;

    target.displayName =
      input.displayName !== undefined
        ? input.displayName.trim() || target.displayName
        : target.displayName;
    target.email = nextEmail;
    target.username = nextUsername;
    target.authProvider = nextProvider;
    target.role = nextRoleSlug;
    target.roleId = nextRoleId;
    target.customPermissions = nextOverrides;
    target.isActive = nextActive;
    if (shouldRevoke) {
      target.tokenVersion += 1;
    }
    target.updatedAt = new Date();

    store.auditLogs.push({
      id: store.nextAuditId++,
      organizationId: actor.organizationId,
      actorUserId: actor.id,
      actorName: actor.displayName || actor.username || actor.email,
      action: shouldRevoke ? 'USER_SUSPENDED' : 'USER_ACCESS_UPDATED',
      targetSummary: `${nextEmail} (${nextRoleSlug})`,
      details: {
        isActive: nextActive,
        role: nextRoleSlug,
        authProvider: nextProvider,
      },
      createdAt: new Date(),
    });
  },

  async adminResetUserPassword(
    actor: DbUser,
    targetUserId: number,
    newPassword: string,
    username?: string
  ): Promise<void> {
    if (!newPassword || newPassword.length < 6) {
      throw new AuthAccessError('New password must be at least 6 characters.', 400);
    }

    const store = getStore();
    const target = store.users.find(
      (u) => u.id === targetUserId && u.organizationId === actor.organizationId
    );
    if (!target) {
      throw new AuthAccessError('Target user not found.', 404);
    }

    let nextUsername = target.username;
    if (username !== undefined && username.trim()) {
      const cleanUsername = username.trim().toLowerCase();
      if (
        store.users.some(
          (u) => u.id !== target.id && u.username?.toLowerCase() === cleanUsername
        )
      ) {
        throw new AuthAccessError('That username is already in use.', 409);
      }
      nextUsername = cleanUsername;
    }
    if (!nextUsername) {
      nextUsername = target.email.split('@')[0].toLowerCase();
    }

    const hadPendingReset = Boolean(target.resetRequestedAt);
    target.username = nextUsername;
    target.passwordHash = await hashPassword(newPassword);
    if (target.authProvider === 'google') {
      target.authProvider = 'both';
    }
    target.tokenVersion += 1;
    target.resetRequestedAt = null;
    target.resetRequestNote = null;
    target.updatedAt = new Date();

    store.auditLogs.push({
      id: store.nextAuditId++,
      organizationId: actor.organizationId,
      actorUserId: actor.id,
      actorName: actor.displayName || actor.username || actor.email,
      action: 'ADMIN_PASSWORD_RESET',
      targetSummary: `${nextUsername} (${target.email})`,
      details: { clearedPendingRequest: hadPendingReset },
      createdAt: new Date(),
    });
  },

  async deleteOrgUser(actor: DbUser, targetUserId: number): Promise<void> {
    if (actor.id === targetUserId) {
      throw new AuthAccessError('You cannot delete your own active account.', 400);
    }

    const store = getStore();
    const target = store.users.find(
      (u) => u.id === targetUserId && u.organizationId === actor.organizationId
    );
    if (!target) {
      throw new AuthAccessError('User not found.', 404);
    }

    if (target.role === 'super_admin') {
      const activeAdmins = store.users.filter(
        (u) =>
          u.organizationId === actor.organizationId &&
          u.role === 'super_admin' &&
          u.isActive
      );
      if (activeAdmins.length <= 1 && activeAdmins.some((a) => a.id === target.id)) {
        throw new AuthAccessError('Cannot delete the last Super Admin.', 400);
      }
    }

    store.users = store.users.filter((u) => u.id !== target.id);
    store.auditLogs.push({
      id: store.nextAuditId++,
      organizationId: actor.organizationId,
      actorUserId: actor.id,
      actorName: actor.displayName || actor.username || actor.email,
      action: 'USER_DELETED',
      targetSummary: `${target.displayName || target.email} (${target.email})`,
      details: { role: target.role },
      createdAt: new Date(),
    });
  },

  async createCustomRole(
    actor: DbUser,
    input: {
      name: string;
      description?: string;
      permissions: unknown;
    }
  ): Promise<void> {
    const name = input.name.trim();
    if (!name) {
      throw new AuthAccessError('Role name is required.', 400);
    }
    const baseSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const slug = baseSlug || `role_${Date.now()}`;
    const perms = cleanPermissions(input.permissions);

    const store = getStore();
    if (
      store.roles.some(
        (r) => r.organizationId === actor.organizationId && r.slug === slug
      )
    ) {
      throw new AuthAccessError('A role with that name already exists.', 409);
    }

    const now = new Date();
    store.roles.push({
      id: store.nextRoleId++,
      organizationId: actor.organizationId,
      slug,
      name,
      description: input.description?.trim() || '',
      isSystem: false,
      permissions: perms,
      createdAt: now,
      updatedAt: now,
    });

    store.auditLogs.push({
      id: store.nextAuditId++,
      organizationId: actor.organizationId,
      actorUserId: actor.id,
      actorName: actor.displayName || actor.username || actor.email,
      action: 'ROLE_CREATED',
      targetSummary: name,
      details: { permissionCount: perms.length },
      createdAt: now,
    });
  },

  async updateRolePermissions(
    actor: DbUser,
    roleId: number,
    input: {
      name?: string;
      description?: string;
      permissions: unknown;
    }
  ): Promise<void> {
    let perms = cleanPermissions(input.permissions);
    const store = getStore();
    const targetRole = store.roles.find(
      (r) => r.id === roleId && r.organizationId === actor.organizationId
    );
    if (!targetRole) {
      throw new AuthAccessError('Role not found.', 404);
    }

    if (targetRole.slug === 'super_admin' && !perms.includes('rbac.manage')) {
      perms = Array.from(new Set([...perms, 'rbac.manage']));
    }

    if (input.name && input.name.trim() && !targetRole.isSystem) {
      targetRole.name = input.name.trim();
    }
    if (input.description !== undefined) {
      targetRole.description = input.description.trim();
    }
    targetRole.permissions = perms;
    targetRole.updatedAt = new Date();

    store.auditLogs.push({
      id: store.nextAuditId++,
      organizationId: actor.organizationId,
      actorUserId: actor.id,
      actorName: actor.displayName || actor.username || actor.email,
      action: 'ROLE_PERMISSIONS_UPDATED',
      targetSummary: targetRole.name,
      details: { permissionCount: perms.length },
      createdAt: new Date(),
    });
  },

  async deleteCustomRole(actor: DbUser, roleId: number): Promise<void> {
    const store = getStore();
    const targetRole = store.roles.find(
      (r) => r.id === roleId && r.organizationId === actor.organizationId
    );
    if (!targetRole) {
      throw new AuthAccessError('Role not found.', 404);
    }
    if (targetRole.isSystem) {
      throw new AuthAccessError('Built-in system roles cannot be deleted.', 400);
    }

    if (store.users.some((u) => u.roleId === targetRole.id)) {
      throw new AuthAccessError(
        'Reassign users currently holding this role before deleting it.',
        400
      );
    }

    store.roles = store.roles.filter((r) => r.id !== targetRole.id);
    store.auditLogs.push({
      id: store.nextAuditId++,
      organizationId: actor.organizationId,
      actorUserId: actor.id,
      actorName: actor.displayName || actor.username || actor.email,
      action: 'ROLE_DELETED',
      targetSummary: targetRole.name,
      details: {},
      createdAt: new Date(),
    });
  },
};
