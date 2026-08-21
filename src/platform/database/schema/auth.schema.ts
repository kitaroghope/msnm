import { pgTable, uuid, varchar, timestamp, boolean, index } from 'drizzle-orm/pg-core';

/**
 * Platform / Auth domain — owns login identity, RBAC, and device-scoped refresh tokens.
 * No other domain may define a table here or duplicate these models.
 */

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  username: varchar('username', { length: 100 }).notNull().unique(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('active'), // invited|active|suspended|locked|archived
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export const roles = pgTable('roles', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 60 }).notNull().unique(),
  name: varchar('name', { length: 120 }).notNull(),
  description: varchar('description', { length: 500 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export const permissions = pgTable('permissions', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 100 }).notNull().unique(), // e.g. "admissions.decision.approve"
  name: varchar('name', { length: 150 }).notNull(),
  description: varchar('description', { length: 500 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const rolePermissions = pgTable('role_permissions', {
  id: uuid('id').primaryKey().defaultRandom(),
  roleId: uuid('role_id').notNull().references(() => roles.id),
  permissionId: uuid('permission_id').notNull().references(() => permissions.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Scoped, revocable role grant. Optional scopeType/scopeId lets a role be
 * global or narrowed to e.g. one department/program. Revoking never deletes
 * the row — it sets revokedBy/revokedAt so the grant remains auditable.
 */
export const userRoles = pgTable(
  'user_roles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id),
    roleId: uuid('role_id').notNull().references(() => roles.id),
    scopeType: varchar('scope_type', { length: 40 }), // null = global
    scopeId: uuid('scope_id'),
    status: varchar('status', { length: 20 }).notNull().default('active'), // active|revoked
    assignedBy: uuid('assigned_by').notNull().references(() => users.id),
    assignedAt: timestamp('assigned_at', { withTimezone: true }).notNull().defaultNow(),
    revokedBy: uuid('revoked_by').references(() => users.id),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (t) => ({
    userIdx: index('user_roles_user_idx').on(t.userId, t.status),
  }),
);

/**
 * Functional institutional positions (Lecturer, HOD, Dean, Coordinator...),
 * modeled the same shape as userRoles: scoped, time-bound, revocable.
 * A StaffProfile is never given a hardcoded "is_hod" style column.
 */
export const staffAssignments = pgTable(
  'staff_assignments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    staffProfileId: uuid('staff_profile_id').notNull().references(() => staffProfiles.id),
    assignmentType: varchar('assignment_type', { length: 60 }).notNull(), // hod|dean|coordinator|lecturer|registrar...
    scopeType: varchar('scope_type', { length: 40 }), // department|program|offering
    scopeId: uuid('scope_id'),
    startDate: timestamp('start_date', { withTimezone: true }).notNull().defaultNow(),
    endDate: timestamp('end_date', { withTimezone: true }),
    status: varchar('status', { length: 20 }).notNull().default('active'), // active|revoked|expired
    assignedBy: uuid('assigned_by').notNull().references(() => users.id),
    revokedBy: uuid('revoked_by').references(() => users.id),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    staffIdx: index('staff_assignments_staff_idx').on(t.staffProfileId, t.status),
  }),
);

export const staffProfiles = pgTable('staff_profiles', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id).unique(),
  staffNumber: varchar('staff_number', { length: 40 }).notNull().unique(),
  firstName: varchar('first_name', { length: 100 }).notNull(),
  lastName: varchar('last_name', { length: 100 }).notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  phone: varchar('phone', { length: 30 }),
  departmentId: uuid('department_id'), // references identity.departments — cross-domain, checked in app layer not FK to avoid domain coupling at schema level
  status: varchar('status', { length: 20 }).notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

/**
 * Rotating refresh tokens, one row per device/client session. Storing only
 * a hash — never the raw token. Enables per-device revoke without logging
 * out other sessions, and theft detection via reuse-of-rotated-token check.
 */
export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id),
    tokenHash: varchar('token_hash', { length: 255 }).notNull(),
    familyId: uuid('family_id').notNull(), // shared across a rotation chain; revoking the family kills the whole chain
    deviceLabel: varchar('device_label', { length: 150 }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revoked: boolean('revoked').notNull().default(false),
    replacedByTokenId: uuid('replaced_by_token_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index('refresh_tokens_user_idx').on(t.userId, t.revoked),
    familyIdx: index('refresh_tokens_family_idx').on(t.familyId),
  }),
);
