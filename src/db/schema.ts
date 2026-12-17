import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface StoredPermissionOverrides {
  allow?: string[];
  deny?: string[];
}

export const organizations = pgTable('organizations', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().default('FinTrix BD Workspace'),
  ownerUid: text('owner_uid'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const roles = pgTable(
  'roles',
  {
    id: serial('id').primaryKey(),
    organizationId: integer('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    description: text('description').default('').notNull(),
    isSystem: boolean('is_system').default(false).notNull(),
    permissions: jsonb('permissions').$type<string[]>().default([]).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('roles_org_slug_idx').on(table.organizationId, table.slug),
  ]
);

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    organizationId: integer('organization_id').references(() => organizations.id, {
      onDelete: 'set null',
    }),
    username: text('username'),
    email: text('email').notNull(),
    displayName: text('display_name'),
    photoUrl: text('photo_url'),
    passwordHash: text('password_hash'),
    authProvider: text('auth_provider').default('google').notNull(),
    role: text('role').notNull().default('super_admin'),
    roleId: integer('role_id').references(() => roles.id, { onDelete: 'set null' }),
    customPermissions: jsonb('custom_permissions')
      .$type<StoredPermissionOverrides>()
      .default({})
      .notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    tokenVersion: integer('token_version').default(1).notNull(),
    resetRequestedAt: timestamp('reset_requested_at'),
    resetRequestNote: text('reset_request_note'),
    lastLoginAt: timestamp('last_login_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('users_username_idx').on(table.username)]
);

export const companyProfiles = pgTable(
  'company_profiles',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    organizationId: integer('organization_id').references(() => organizations.id, {
      onDelete: 'cascade',
    }),
    companyName: text('company_name').notNull(),
    legalName: text('legal_name'),
    binNumber: text('bin_number'),
    tinNumber: text('tin_number'),
    currency: text('currency').notNull().default('BDT'),
    profileData: jsonb('profile_data').$type<Record<string, unknown>>().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('company_profiles_org_idx').on(table.organizationId)]
);

export const accountingDatasets = pgTable(
  'accounting_datasets',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    organizationId: integer('organization_id').references(() => organizations.id, {
      onDelete: 'cascade',
    }),
    datasetKey: text('dataset_key').notNull(),
    payload: jsonb('payload').$type<unknown>().notNull(),
    recordCount: integer('record_count').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('accounting_datasets_user_key_idx').on(table.userId, table.datasetKey),
    index('accounting_datasets_org_key_idx').on(table.organizationId, table.datasetKey),
  ]
);

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  organizationId: integer('organization_id')
    .references(() => organizations.id, { onDelete: 'cascade' })
    .notNull(),
  actorUserId: integer('actor_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  actorName: text('actor_name').notNull(),
  action: text('action').notNull(),
  targetSummary: text('target_summary').notNull(),
  details: jsonb('details').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const organizationsRelations = relations(organizations, ({ many }) => ({
  users: many(users),
  roles: many(roles),
  companyProfiles: many(companyProfiles),
  datasets: many(accountingDatasets),
  auditLogs: many(auditLogs),
}));

export const rolesRelations = relations(roles, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [roles.organizationId],
    references: [organizations.id],
  }),
  users: many(users),
}));

export const usersRelations = relations(users, ({ one }) => ({
  organization: one(organizations, {
    fields: [users.organizationId],
    references: [organizations.id],
  }),
  assignedRole: one(roles, {
    fields: [users.roleId],
    references: [roles.id],
  }),
}));

export const companyProfilesRelations = relations(companyProfiles, ({ one }) => ({
  owner: one(users, {
    fields: [companyProfiles.userId],
    references: [users.id],
  }),
  organization: one(organizations, {
    fields: [companyProfiles.organizationId],
    references: [organizations.id],
  }),
}));

export const accountingDatasetsRelations = relations(accountingDatasets, ({ one }) => ({
  owner: one(users, {
    fields: [accountingDatasets.userId],
    references: [users.id],
  }),
  organization: one(organizations, {
    fields: [accountingDatasets.organizationId],
    references: [organizations.id],
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  organization: one(organizations, {
    fields: [auditLogs.organizationId],
    references: [organizations.id],
  }),
  actor: one(users, {
    fields: [auditLogs.actorUserId],
    references: [users.id],
  }),
}));
