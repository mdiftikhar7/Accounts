import crypto from 'node:crypto';
import { eq, isNull, sql } from 'drizzle-orm';
import { db, isSqlConfigured } from './index.ts';
import { AuthAccessError } from './errors.ts';
import { memoryAuthDb } from './memoryStore.ts';
import {
  accountingDatasets,
  auditLogs,
  companyProfiles,
  organizations,
  roles,
  users,
  type StoredPermissionOverrides,
} from './schema.ts';
import { hashPassword, verifyPassword } from '../lib/security.ts';
import {
  DEFAULT_SYSTEM_ROLES,
  resolveEffectivePermissions,
  type PermissionKey,
  type UserPermissionOverrides,
} from '../rbac/permissions.ts';

export { AuthAccessError };

export interface DbUser {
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
  tokenVersion: number;
  hasPassword: boolean;
}

type UserRow = typeof users.$inferSelect;

async function ensureOrganizationForFirstOwner(userRow: UserRow): Promise<UserRow> {
  if (userRow.organizationId) {
    return userRow;
  }

  return await db.transaction(async (tx) => {
    let [org] = await tx.select().from(organizations).limit(1);

    if (!org) {
      const [createdOrg] = await tx
        .insert(organizations)
        .values({
          name: 'FinTrix BD Workspace',
          ownerUid: userRow.uid,
        })
        .returning();
      org = createdOrg;

      for (const seedRole of DEFAULT_SYSTEM_ROLES) {
        await tx
          .insert(roles)
          .values({
            organizationId: org.id,
            slug: seedRole.slug,
            name: seedRole.name,
            description: seedRole.description,
            isSystem: seedRole.isSystem,
            permissions: [...seedRole.permissions],
          })
          .onConflictDoNothing();
      }
    }

    const normalizedRoleSlug =
      !userRow.role || userRow.role === 'admin' || userRow.role === 'owner'
        ? 'super_admin'
        : userRow.role;

    const [matchingRole] = await tx
      .select()
      .from(roles)
      .where(sql`${roles.organizationId} = ${org.id} AND ${roles.slug} = ${normalizedRoleSlug}`)
      .limit(1);

    const [updatedUser] = await tx
      .update(users)
      .set({
        organizationId: org.id,
        role: matchingRole?.slug ?? normalizedRoleSlug,
        roleId: matchingRole?.id ?? userRow.roleId,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userRow.id))
      .returning();

    // Backfill legacy organizationId on company_profiles and accounting_datasets for this owner
    await tx
      .update(companyProfiles)
      .set({ organizationId: org.id })
      .where(sql`${companyProfiles.userId} = ${userRow.id} AND ${companyProfiles.organizationId} IS NULL`);

    await tx
      .update(accountingDatasets)
      .set({ organizationId: org.id })
      .where(sql`${accountingDatasets.userId} = ${userRow.id} AND ${accountingDatasets.organizationId} IS NULL`);

    return updatedUser;
  });
}

export async function buildAuthenticatedDbUser(rawUser: UserRow): Promise<DbUser> {
  const userRow = await ensureOrganizationForFirstOwner(rawUser);
  const orgId = userRow.organizationId!;

  const [orgRow] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1);

  const normalizedRoleSlug =
    userRow.role === 'admin' || userRow.role === 'owner' || orgRow?.ownerUid === userRow.uid
      ? userRow.role === 'admin' || userRow.role === 'owner' || !userRow.roleId
        ? 'super_admin'
        : userRow.role
      : userRow.role;

  let roleRow: typeof roles.$inferSelect | undefined;
  if (userRow.roleId) {
    const [byId] = await db.select().from(roles).where(eq(roles.id, userRow.roleId)).limit(1);
    roleRow = byId;
  }
  if (!roleRow) {
    const [bySlug] = await db
      .select()
      .from(roles)
      .where(sql`${roles.organizationId} = ${orgId} AND ${roles.slug} = ${normalizedRoleSlug}`)
      .limit(1);
    roleRow = bySlug;
  }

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

export async function getAuthSetupStatus(): Promise<{
  hasUsers: boolean;
  hasLocalUsers: boolean;
}> {
  if (!isSqlConfigured) return memoryAuthDb.getAuthSetupStatus();
  try {
    const allUsers = await db
      .select({
        id: users.id,
        passwordHash: users.passwordHash,
      })
      .from(users);

    return {
      hasUsers: allUsers.length > 0,
      hasLocalUsers: allUsers.some((u) => Boolean(u.passwordHash)),
    };
  } catch (error) {
    console.error('[DB getAuthSetupStatus failed]:', error);
    throw new Error('Unable to check workspace initialization status.', { cause: error });
  }
}

export async function createInitialLocalAdmin(input: {
  username: string;
  email: string;
  password: string;
  displayName?: string;
}): Promise<DbUser> {
  if (!isSqlConfigured) return memoryAuthDb.createInitialLocalAdmin(input);
  const normalizedUsername = input.username.trim().toLowerCase();
  const normalizedEmail = input.email.trim().toLowerCase();

  try {
    const existingUsers = await db.select({ id: users.id }).from(users).limit(1);
    if (existingUsers.length > 0) {
      throw new AuthAccessError(
        'Initial administrator has already been configured. Please sign in or contact your workspace admin.',
        409
      );
    }

    const passwordHash = await hashPassword(input.password);
    const localUid = `local:${crypto.randomUUID()}`;

    const createdUser = await db.transaction(async (tx) => {
      const [org] = await tx
        .insert(organizations)
        .values({
          name: 'FinTrix BD Workspace',
          ownerUid: localUid,
        })
        .returning();

      let superAdminRoleId: number | null = null;
      for (const seedRole of DEFAULT_SYSTEM_ROLES) {
        const [insertedRole] = await tx
          .insert(roles)
          .values({
            organizationId: org.id,
            slug: seedRole.slug,
            name: seedRole.name,
            description: seedRole.description,
            isSystem: seedRole.isSystem,
            permissions: [...seedRole.permissions],
          })
          .returning();
        if (seedRole.slug === 'super_admin') {
          superAdminRoleId = insertedRole.id;
        }
      }

      const [insertedUser] = await tx
        .insert(users)
        .values({
          uid: localUid,
          organizationId: org.id,
          username: normalizedUsername,
          email: normalizedEmail,
          displayName: input.displayName?.trim() || normalizedUsername,
          passwordHash,
          authProvider: 'both',
          role: 'super_admin',
          roleId: superAdminRoleId,
          customPermissions: {},
          isActive: true,
          tokenVersion: 1,
          lastLoginAt: new Date(),
        })
        .returning();

      await tx.insert(auditLogs).values({
        organizationId: org.id,
        actorUserId: insertedUser.id,
        actorName: insertedUser.displayName || normalizedUsername,
        action: 'INITIAL_ADMIN_CREATED',
        targetSummary: `${normalizedUsername} (${normalizedEmail})`,
        details: { role: 'super_admin' },
      });

      return insertedUser;
    });

    return await buildAuthenticatedDbUser(createdUser);
  } catch (error) {
    if (error instanceof AuthAccessError) throw error;
    console.error('[DB createInitialLocalAdmin failed]:', error);
    throw new Error('Unable to create initial administrator account.', { cause: error });
  }
}

export async function authenticateWithGoogle(
  uid: string,
  email: string,
  displayName?: string | null,
  photoUrl?: string | null
): Promise<DbUser> {
  if (!isSqlConfigured) {
    return memoryAuthDb.authenticateWithGoogle(uid, email, displayName, photoUrl);
  }
  const normalizedEmail = email.trim().toLowerCase();

  try {
    // 1. Check by exact Firebase UID
    const [byUid] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (byUid) {
      if (!byUid.isActive) {
        throw new AuthAccessError('Your account has been deactivated by an administrator.', 403);
      }

      const [updated] = await db
        .update(users)
        .set({
          email: normalizedEmail || byUid.email,
          displayName: displayName ?? byUid.displayName,
          photoUrl: photoUrl ?? byUid.photoUrl,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(users.id, byUid.id))
        .returning();

      return await buildAuthenticatedDbUser(updated);
    }

    // 2. Check by matching email (e.g. invited by Admin in RBAC before first Gmail sign-in)
    if (normalizedEmail) {
      const [byEmail] = await db
        .select()
        .from(users)
        .where(sql`LOWER(${users.email}) = ${normalizedEmail}`)
        .limit(1);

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

        const nextUid = byEmail.uid.startsWith('local:') || byEmail.uid.startsWith('invited:')
          ? uid
          : byEmail.uid;

        const [updated] = await db
          .update(users)
          .set({
            uid: nextUid,
            displayName: byEmail.displayName || displayName || null,
            photoUrl: photoUrl ?? byEmail.photoUrl,
            authProvider: byEmail.passwordHash ? 'both' : 'google',
            lastLoginAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(users.id, byEmail.id))
          .returning();

        return await buildAuthenticatedDbUser(updated);
      }
    }

    // 3. No matching user found: allow automatic Super Admin creation ONLY if workspace has zero users
    const [anyUser] = await db.select({ id: users.id }).from(users).limit(1);
    if (anyUser) {
      throw new AuthAccessError(
        'Access denied: your Gmail address is not registered in this workspace. Ask your Administrator to add your account in User Access & Control.',
        403
      );
    }

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        displayName: displayName ?? null,
        photoUrl: photoUrl ?? null,
        authProvider: 'google',
        role: 'super_admin',
        isActive: true,
        lastLoginAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          displayName: displayName ?? null,
          photoUrl: photoUrl ?? null,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
        },
      })
      .returning();

    return await buildAuthenticatedDbUser(created);
  } catch (error) {
    if (error instanceof AuthAccessError) throw error;
    console.error('[DB authenticateWithGoogle failed]:', error);
    throw new Error('Unable to authenticate with Google account.', { cause: error });
  }
}

export async function authenticateWithCredentials(
  identifier: string,
  password: string
): Promise<DbUser> {
  if (!isSqlConfigured) {
    return memoryAuthDb.authenticateWithCredentials(identifier, password);
  }
  const normalized = identifier.trim().toLowerCase();
  if (!normalized || !password) {
    throw new AuthAccessError('Username/email and password are required.', 400);
  }

  try {
    const [matched] = await db
      .select()
      .from(users)
      .where(
        sql`LOWER(${users.username}) = ${normalized} OR LOWER(${users.email}) = ${normalized}`
      )
      .limit(1);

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
      throw new AuthAccessError(
        'Your account has been suspended by an administrator.',
        403
      );
    }

    const [updated] = await db
      .update(users)
      .set({
        lastLoginAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, matched.id))
      .returning();

    return await buildAuthenticatedDbUser(updated);
  } catch (error) {
    if (error instanceof AuthAccessError) throw error;
    console.error('[DB authenticateWithCredentials failed]:', error);
    throw new Error('Unable to verify credentials right now.', { cause: error });
  }
}

export async function getUserForCustomToken(
  userId: number,
  expectedTokenVersion: number
): Promise<DbUser | null> {
  if (!isSqlConfigured) {
    return memoryAuthDb.getUserForCustomToken(userId, expectedTokenVersion);
  }
  try {
    const [row] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!row || !row.isActive || row.tokenVersion !== expectedTokenVersion) {
      return null;
    }
    return await buildAuthenticatedDbUser(row);
  } catch (error) {
    console.error('[DB getUserForCustomToken failed]:', error);
    throw new Error('Unable to validate user session.', { cause: error });
  }
}

export async function requestPasswordReset(
  identifier: string,
  note?: string
): Promise<void> {
  if (!isSqlConfigured) {
    return memoryAuthDb.requestPasswordReset(identifier, note);
  }
  const normalized = identifier.trim().toLowerCase();
  if (!normalized) return;

  try {
    const [matched] = await db
      .select()
      .from(users)
      .where(
        sql`LOWER(${users.username}) = ${normalized} OR LOWER(${users.email}) = ${normalized}`
      )
      .limit(1);

    if (!matched || !matched.isActive) {
      return;
    }

    const cleanNote = note?.trim().slice(0, 300) || 'Requested via Forgot Password on login screen.';

    await db
      .update(users)
      .set({
        resetRequestedAt: new Date(),
        resetRequestNote: cleanNote,
        updatedAt: new Date(),
      })
      .where(eq(users.id, matched.id));

    if (matched.organizationId) {
      await db.insert(auditLogs).values({
        organizationId: matched.organizationId,
        actorUserId: matched.id,
        actorName: matched.displayName || matched.username || matched.email,
        action: 'PASSWORD_RESET_REQUESTED',
        targetSummary: matched.username || matched.email,
        details: { note: cleanNote },
      });
    }
  } catch (error) {
    console.error('[DB requestPasswordReset failed]:', error);
    throw new Error('Unable to submit password reset request.', { cause: error });
  }
}

export async function changeOwnPassword(
  userId: number,
  currentPassword: string | undefined,
  newPassword: string,
  newUsername?: string
): Promise<DbUser> {
  if (!isSqlConfigured) {
    return memoryAuthDb.changeOwnPassword(userId, currentPassword, newPassword, newUsername);
  }
  try {
    const [userRow] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!userRow) {
      throw new AuthAccessError('User account not found.', 404);
    }

    if (userRow.passwordHash) {
      const valid = await verifyPassword(currentPassword || '', userRow.passwordHash);
      if (!valid) {
        throw new AuthAccessError('Current password is incorrect.', 400);
      }
    }

    let nextUsername = userRow.username;
    if (newUsername !== undefined && newUsername.trim()) {
      const candidate = newUsername.trim().toLowerCase();
      const [conflict] = await db
        .select({ id: users.id })
        .from(users)
        .where(sql`LOWER(${users.username}) = ${candidate} AND ${users.id} != ${userId}`)
        .limit(1);
      if (conflict) {
        throw new AuthAccessError('That username is already taken.', 409);
      }
      nextUsername = candidate;
    }

    const nextHash = await hashPassword(newPassword);
    const nextProvider =
      userRow.authProvider === 'google' ? 'both' : userRow.authProvider;

    const [updated] = await db
      .update(users)
      .set({
        username: nextUsername,
        passwordHash: nextHash,
        authProvider: nextProvider,
        resetRequestedAt: null,
        resetRequestNote: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();

    if (updated.organizationId) {
      await db.insert(auditLogs).values({
        organizationId: updated.organizationId,
        actorUserId: updated.id,
        actorName: updated.displayName || updated.username || updated.email,
        action: 'SELF_PASSWORD_UPDATED',
        targetSummary: updated.username || updated.email,
        details: {},
      });
    }

    return await buildAuthenticatedDbUser(updated);
  } catch (error) {
    if (error instanceof AuthAccessError) throw error;
    console.error('[DB changeOwnPassword failed]:', error);
    throw new Error('Unable to update password.', { cause: error });
  }
}

export async function recordUnusedLegacyBackfillCheck(orgId: number, ownerId: number): Promise<void> {
  if (!isSqlConfigured) return;
  await db
    .update(companyProfiles)
    .set({ organizationId: orgId })
    .where(sql`${companyProfiles.userId} = ${ownerId} AND ${isNull(companyProfiles.organizationId)}`);
}

export type { StoredPermissionOverrides };
