import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  citext,
  createdOnly,
  inet,
  pk,
  softDelete,
  timestamps,
  tstz,
} from "./_helpers";

/* ------------------------------------------------------------------ */
/* Group A: identity, roles and permissions                            */
/* ------------------------------------------------------------------ */

export const roles = pgTable("roles", {
  id: pk(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  isSystem: boolean("is_system").notNull().default(true),
  ...timestamps,
});

export const permissions = pgTable(
  "permissions",
  {
    id: pk(),
    key: text("key").notNull().unique(),
    module: text("module").notNull(),
    description: text("description"),
    ...timestamps,
  },
  (t) => [index("permissions_module_idx").on(t.module)],
);

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: uuid("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
    ...createdOnly,
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permissionId] })],
);

/**
 * Better Auth "user" model, mapped onto the `users` table.
 * Property names follow Better Auth field names (camelCase) on purpose.
 */
export const users = pgTable(
  "users",
  {
    id: pk(),
    name: text("name").notNull(),
    username: citext("username").notNull().unique(),
    displayUsername: text("display_username"),
    email: citext("email"),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    status: text("status").notNull().default("active"),
    mustChangePassword: boolean("must_change_password").notNull().default(true),
    passwordChangedAt: tstz("password_changed_at"),
    lastLoginAt: tstz("last_login_at"),
    lastLoginIp: inet("last_login_ip"),
    lockedUntil: tstz("locked_until"),
    createdBy: uuid("created_by").references((): AnyPgColumn => users.id, {
      onDelete: "restrict",
    }),
    ...softDelete,
    ...timestamps,
  },
  (t) => [
    uniqueIndex("users_email_unique")
      .on(t.email)
      .where(sql`${t.email} is not null`),
    index("users_role_status_idx").on(t.roleId, t.status),
    check(
      "users_status_check",
      sql`${t.status} in ('active', 'suspended', 'archived')`,
    ),
  ],
);

export const userPermissions = pgTable(
  "user_permissions",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    permissionId: uuid("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
    effect: text("effect").notNull(),
    reason: text("reason"),
    grantedBy: uuid("granted_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    ...timestamps,
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.permissionId] }),
    check("user_permissions_effect_check", sql`${t.effect} in ('grant', 'deny')`),
  ],
);

/** Better Auth "account" model: holds the password hash apart from the user row. */
export const accounts = pgTable(
  "accounts",
  {
    id: pk(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    password: text("password"),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: tstz("access_token_expires_at"),
    refreshTokenExpiresAt: tstz("refresh_token_expires_at"),
    scope: text("scope"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("accounts_provider_account_unique").on(t.providerId, t.accountId),
    index("accounts_user_idx").on(t.userId),
  ],
);

/** Better Auth "session" model: database sessions so Admin can revoke any login. */
export const sessions = pgTable(
  "sessions",
  {
    id: pk(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: tstz("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    ...timestamps,
  },
  (t) => [
    index("sessions_user_idx").on(t.userId),
    index("sessions_expires_idx").on(t.expiresAt),
  ],
);

export const verifications = pgTable(
  "verifications",
  {
    id: pk(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: tstz("expires_at").notNull(),
    ...timestamps,
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

/** Database-backed rate limiting used by Better Auth (no id, no timestamps). */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request_at", { mode: "number" }).notNull(),
});
