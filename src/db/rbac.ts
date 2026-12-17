import crypto from 'node:crypto';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db, isSqlConfigured } from './index.ts';
import { memoryRbacDb } from './memoryStore.ts';
import { auditLogs, roles, users } from './schema.ts';
import { AuthAccessError, type DbUser } from './users.ts';
import { hashPassword } from '../lib/security.ts';
import {
  isValidPermissionKey,
  resolveEffectivePermissions,
  type PermissionKey,
  type UserPermissionOverrides,
} from '../rbac/permissions.ts';

export interface RbacUserView {
  id: number;
  uid: string;
  username: string | null;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  authProvider: string;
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

export interface RbacRoleView {
  id: number;
  slug: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: PermissionKey[];
  userCount: number;
}

export interface AuditLogView {
  id: number;
  actorName: string;
  action: string;
  targetSummary: string;
  details: Record<string, unknown>;
  createdAt: string;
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
  // Ensure no key appears in both allow and deny simultaneously
  const cleanAllow = allow.filter((k) => !denySet.has(k));
  return {
    ...(cleanAllow.length > 0 ? { allow: cleanAllow } : {}),
    ...(denySet.size > 0 ? { deny: Array.from(denySet) } : {}),
  };
}

export async function getRbacOverview(organizationId: number): Promise<{
  users: RbacUserView[];
  roles: RbacRoleView[];
  auditLogs: AuditLogView[];
}> {
  if (!isSqlConfigured) return memoryRbacDb.getRbacOverview(organizationId);
  try {
    const roleRows = await db
      .select()
      .from(roles)
      .where(eq(roles.organizationId, organizationId))
      .orderBy(roles.id);

    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.organizationId, organizationId))
      .orderBy(users.id);

    const logRows = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.organizationId, organizationId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(80);

    const roleMapById = new Map(roleRows.map((r) => [r.id, r]));
    const roleMapBySlug = new Map(roleRows.map((r) => [r.slug, r]));
    const userCountByRoleId = new Map<number, number>();

    const userViews: RbacUserView[] = userRows.map((u) => {
      const assignedRole =
        (u.roleId ? roleMapById.get(u.roleId) : undefined) ??
        roleMapBySlug.get(u.role);
      if (assignedRole) {
        userCountByRoleId.set(
          assignedRole.id,
          (userCountByRoleId.get(assignedRole.id) || 0) + 1
        );
      }
      const basePerms = assignedRole?.permissions || [];
      const overrides = cleanOverrides(u.customPermissions);
      const effectivePermissions = resolveEffectivePermissions(basePerms, overrides);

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
  } catch (error) {
    console.error('[DB getRbacOverview failed]:', error);
    throw new Error('Unable to load user access and role settings.', { cause: error });
  }
}

export async function createOrgUser(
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
  if (!isSqlConfigured) return memoryRbacDb.createOrgUser(actor, input);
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

  try {
    await db.transaction(async (tx) => {
      const [targetRole] = await tx
        .select()
        .from(roles)
        .where(
          and(
            eq(roles.id, input.roleId),
            eq(roles.organizationId, actor.organizationId)
          )
        )
        .limit(1);

      if (!targetRole) {
        throw new AuthAccessError('Selected role does not exist.', 400);
      }

      const [emailExists] = await tx
        .select({ id: users.id })
        .from(users)
        .where(sql`LOWER(${users.email}) = ${email}`)
        .limit(1);
      if (emailExists) {
        throw new AuthAccessError('A user with this email already exists.', 409);
      }

      if (username) {
        const [usernameExists] = await tx
          .select({ id: users.id })
          .from(users)
          .where(sql`LOWER(${users.username}) = ${username}`)
          .limit(1);
        if (usernameExists) {
          throw new AuthAccessError('That username is already taken.', 409);
        }
      }

      const passwordHash =
        input.password && input.authProvider !== 'google'
          ? await hashPassword(input.password)
          : null;

      const uid =
        input.authProvider === 'google'
          ? `invited:${crypto.randomUUID()}`
          : `local:${crypto.randomUUID()}`;

      await tx.insert(users).values({
        uid,
        organizationId: actor.organizationId,
        username,
        email,
        displayName,
        passwordHash,
        authProvider: input.authProvider,
        role: targetRole.slug,
        roleId: targetRole.id,
        customPermissions: {},
        isActive: input.isActive !== false,
        tokenVersion: 1,
      });

      await tx.insert(auditLogs).values({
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
      });
    });
  } catch (error) {
    if (error instanceof AuthAccessError) throw error;
    console.error('[DB createOrgUser failed]:', error);
    throw new Error('Unable to create user account.', { cause: error });
  }
}

export async function updateOrgUser(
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
  if (!isSqlConfigured) return memoryRbacDb.updateOrgUser(actor, targetUserId, input);
  try {
    await db.transaction(async (tx) => {
      const [target] = await tx
        .select()
        .from(users)
        .where(
          and(
            eq(users.id, targetUserId),
            eq(users.organizationId, actor.organizationId)
          )
        )
        .limit(1);

      if (!target) {
        throw new AuthAccessError('Target user not found.', 404);
      }

      let nextRoleSlug = target.role;
      let nextRoleId = target.roleId;

      if (input.roleId !== undefined) {
        const [roleRow] = await tx
          .select()
          .from(roles)
          .where(
            and(
              eq(roles.id, input.roleId),
              eq(roles.organizationId, actor.organizationId)
            )
          )
          .limit(1);
        if (!roleRow) {
          throw new AuthAccessError('Selected role not found.', 400);
        }
        nextRoleSlug = roleRow.slug;
        nextRoleId = roleRow.id;
      }

      const nextActive =
        input.isActive !== undefined ? input.isActive : target.isActive;

      if (target.id === actor.id && !nextActive) {
        throw new AuthAccessError('You cannot suspend your own active account.', 400);
      }

      // Guardrail: ensure at least one active super_admin always remains
      if (target.role === 'super_admin' && (nextRoleSlug !== 'super_admin' || !nextActive)) {
        const activeAdmins = await tx
          .select({ id: users.id })
          .from(users)
          .where(
            and(
              eq(users.organizationId, actor.organizationId),
              eq(users.role, 'super_admin'),
              eq(users.isActive, true)
            )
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
        const [dup] = await tx
          .select({ id: users.id })
          .from(users)
          .where(sql`LOWER(${users.email}) = ${cleanEmail} AND ${users.id} != ${target.id}`)
          .limit(1);
        if (dup) {
          throw new AuthAccessError('Another user already uses that email.', 409);
        }
        nextEmail = cleanEmail;
      }

      let nextUsername = target.username;
      if (input.username !== undefined) {
        const cleanUsername = input.username ? input.username.trim().toLowerCase() : null;
        if (cleanUsername) {
          const [dup] = await tx
            .select({ id: users.id })
            .from(users)
            .where(
              sql`LOWER(${users.username}) = ${cleanUsername} AND ${users.id} != ${target.id}`
            )
            .limit(1);
          if (dup) {
            throw new AuthAccessError('Another user already uses that username.', 409);
          }
        }
        nextUsername = cleanUsername;
      }

      const nextProvider = input.authProvider ?? target.authProvider;
      if ((nextProvider === 'local' || nextProvider === 'both') && !target.passwordHash) {
        // Still allow saving provider if they plan to set password, or prompt cleanly only if no password?
        // Allowing admin to enable 'both' and set password in next action is helpful, keep clean.
      }

      const nextOverrides =
        input.customPermissions !== undefined
          ? cleanOverrides(input.customPermissions)
          : target.customPermissions;

      // Bump tokenVersion whenever account is suspended so active custom sessions revoke immediately
      const shouldRevoke = !nextActive && target.isActive;

      await tx
        .update(users)
        .set({
          displayName:
            input.displayName !== undefined
              ? input.displayName.trim() || target.displayName
              : target.displayName,
          email: nextEmail,
          username: nextUsername,
          authProvider: nextProvider,
          role: nextRoleSlug,
          roleId: nextRoleId,
          customPermissions: nextOverrides,
          isActive: nextActive,
          tokenVersion: shouldRevoke ? target.tokenVersion + 1 : target.tokenVersion,
          updatedAt: new Date(),
        })
        .where(eq(users.id, target.id));

      await tx.insert(auditLogs).values({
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
      });
    });
  } catch (error) {
    if (error instanceof AuthAccessError) throw error;
    console.error('[DB updateOrgUser failed]:', error);
    throw new Error('Unable to update user access.', { cause: error });
  }
}

export async function adminResetUserPassword(
  actor: DbUser,
  targetUserId: number,
  newPassword: string,
  username?: string
): Promise<void> {
  if (!isSqlConfigured) {
    return memoryRbacDb.adminResetUserPassword(actor, targetUserId, newPassword, username);
  }
  if (!newPassword || newPassword.length < 6) {
    throw new AuthAccessError('New password must be at least 6 characters.', 400);
  }

  try {
    await db.transaction(async (tx) => {
      const [target] = await tx
        .select()
        .from(users)
        .where(
          and(
            eq(users.id, targetUserId),
            eq(users.organizationId, actor.organizationId)
          )
        )
        .limit(1);

      if (!target) {
        throw new AuthAccessError('Target user not found.', 404);
      }

      let nextUsername = target.username;
      if (username !== undefined && username.trim()) {
        const cleanUsername = username.trim().toLowerCase();
        const [dup] = await tx
          .select({ id: users.id })
          .from(users)
          .where(
            sql`LOWER(${users.username}) = ${cleanUsername} AND ${users.id} != ${target.id}`
          )
          .limit(1);
        if (dup) {
          throw new AuthAccessError('That username is already in use.', 409);
        }
        nextUsername = cleanUsername;
      }

      if (!nextUsername) {
        nextUsername = target.email.split('@')[0].toLowerCase();
      }

      const passwordHash = await hashPassword(newPassword);
      const nextProvider =
        target.authProvider === 'google' ? 'both' : target.authProvider;

      await tx
        .update(users)
        .set({
          username: nextUsername,
          passwordHash,
          authProvider: nextProvider,
          tokenVersion: target.tokenVersion + 1,
          resetRequestedAt: null,
          resetRequestNote: null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, target.id));

      await tx.insert(auditLogs).values({
        organizationId: actor.organizationId,
        actorUserId: actor.id,
        actorName: actor.displayName || actor.username || actor.email,
        action: 'ADMIN_PASSWORD_RESET',
        targetSummary: `${nextUsername} (${target.email})`,
        details: { clearedPendingRequest: Boolean(target.resetRequestedAt) },
      });
    });
  } catch (error) {
    if (error instanceof AuthAccessError) throw error;
    console.error('[DB adminResetUserPassword failed]:', error);
    throw new Error('Unable to reset user password.', { cause: error });
  }
}

export async function deleteOrgUser(actor: DbUser, targetUserId: number): Promise<void> {
  if (!isSqlConfigured) return memoryRbacDb.deleteOrgUser(actor, targetUserId);
  if (actor.id === targetUserId) {
    throw new AuthAccessError('You cannot delete your own active account.', 400);
  }

  try {
    await db.transaction(async (tx) => {
      const [target] = await tx
        .select()
        .from(users)
        .where(
          and(
            eq(users.id, targetUserId),
            eq(users.organizationId, actor.organizationId)
          )
        )
        .limit(1);

      if (!target) {
        throw new AuthAccessError('User not found.', 404);
      }

      if (target.role === 'super_admin') {
        const activeAdmins = await tx
          .select({ id: users.id })
          .from(users)
          .where(
            and(
              eq(users.organizationId, actor.organizationId),
              eq(users.role, 'super_admin'),
              eq(users.isActive, true)
            )
          );
        if (activeAdmins.length <= 1 && activeAdmins.some((a) => a.id === target.id)) {
          throw new AuthAccessError('Cannot delete the last Super Admin.', 400);
        }
      }

      await tx.delete(users).where(eq(users.id, target.id));

      await tx.insert(auditLogs).values({
        organizationId: actor.organizationId,
        actorUserId: actor.id,
        actorName: actor.displayName || actor.username || actor.email,
        action: 'USER_DELETED',
        targetSummary: `${target.displayName || target.email} (${target.email})`,
        details: { role: target.role },
      });
    });
  } catch (error) {
    if (error instanceof AuthAccessError) throw error;
    console.error('[DB deleteOrgUser failed]:', error);
    throw new Error('Unable to delete user.', { cause: error });
  }
}

export async function createCustomRole(
  actor: DbUser,
  input: {
    name: string;
    description?: string;
    permissions: unknown;
  }
): Promise<void> {
  if (!isSqlConfigured) return memoryRbacDb.createCustomRole(actor, input);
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

  try {
    await db.transaction(async (tx) => {
      const [dup] = await tx
        .select({ id: roles.id })
        .from(roles)
        .where(
          and(
            eq(roles.organizationId, actor.organizationId),
            eq(roles.slug, slug)
          )
        )
        .limit(1);
      if (dup) {
        throw new AuthAccessError('A role with that name already exists.', 409);
      }

      await tx.insert(roles).values({
        organizationId: actor.organizationId,
        slug,
        name,
        description: input.description?.trim() || '',
        isSystem: false,
        permissions: perms,
      });

      await tx.insert(auditLogs).values({
        organizationId: actor.organizationId,
        actorUserId: actor.id,
        actorName: actor.displayName || actor.username || actor.email,
        action: 'ROLE_CREATED',
        targetSummary: name,
        details: { permissionCount: perms.length },
      });
    });
  } catch (error) {
    if (error instanceof AuthAccessError) throw error;
    console.error('[DB createCustomRole failed]:', error);
    throw new Error('Unable to create role.', { cause: error });
  }
}

export async function updateRolePermissions(
  actor: DbUser,
  roleId: number,
  input: {
    name?: string;
    description?: string;
    permissions: unknown;
  }
): Promise<void> {
  if (!isSqlConfigured) return memoryRbacDb.updateRolePermissions(actor, roleId, input);
  let perms = cleanPermissions(input.permissions);

  try {
    await db.transaction(async (tx) => {
      const [targetRole] = await tx
        .select()
        .from(roles)
        .where(
          and(
            eq(roles.id, roleId),
            eq(roles.organizationId, actor.organizationId)
          )
        )
        .limit(1);

      if (!targetRole) {
        throw new AuthAccessError('Role not found.', 404);
      }

      if (targetRole.slug === 'super_admin' && !perms.includes('rbac.manage')) {
        perms = Array.from(new Set([...perms, 'rbac.manage']));
      }

      await tx
        .update(roles)
        .set({
          name:
            input.name && input.name.trim() && !targetRole.isSystem
              ? input.name.trim()
              : targetRole.name,
          description:
            input.description !== undefined
              ? input.description.trim()
              : targetRole.description,
          permissions: perms,
          updatedAt: new Date(),
        })
        .where(eq(roles.id, targetRole.id));

      await tx.insert(auditLogs).values({
        organizationId: actor.organizationId,
        actorUserId: actor.id,
        actorName: actor.displayName || actor.username || actor.email,
        action: 'ROLE_PERMISSIONS_UPDATED',
        targetSummary: targetRole.name,
        details: { permissionCount: perms.length },
      });
    });
  } catch (error) {
    if (error instanceof AuthAccessError) throw error;
    console.error('[DB updateRolePermissions failed]:', error);
    throw new Error('Unable to update role permissions.', { cause: error });
  }
}

export async function deleteCustomRole(actor: DbUser, roleId: number): Promise<void> {
  if (!isSqlConfigured) return memoryRbacDb.deleteCustomRole(actor, roleId);
  try {
    await db.transaction(async (tx) => {
      const [targetRole] = await tx
        .select()
        .from(roles)
        .where(
          and(
            eq(roles.id, roleId),
            eq(roles.organizationId, actor.organizationId)
          )
        )
        .limit(1);

      if (!targetRole) {
        throw new AuthAccessError('Role not found.', 404);
      }
      if (targetRole.isSystem) {
        throw new AuthAccessError('Built-in system roles cannot be deleted.', 400);
      }

      const [assignedUser] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.roleId, targetRole.id))
        .limit(1);
      if (assignedUser) {
        throw new AuthAccessError(
          'Reassign users currently holding this role before deleting it.',
          400
        );
      }

      await tx.delete(roles).where(eq(roles.id, targetRole.id));

      await tx.insert(auditLogs).values({
        organizationId: actor.organizationId,
        actorUserId: actor.id,
        actorName: actor.displayName || actor.username || actor.email,
        action: 'ROLE_DELETED',
        targetSummary: targetRole.name,
        details: {},
      });
    });
  } catch (error) {
    if (error instanceof AuthAccessError) throw error;
    console.error('[DB deleteCustomRole failed]:', error);
    throw new Error('Unable to delete role.', { cause: error });
  }
}
