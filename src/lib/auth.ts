import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { env } from "@/lib/env";
import { MIN_LENGTH, MAX_LENGTH } from "@/lib/password-policy";
import { databaseRateLimitStorage } from "@/lib/rate-limit-storage";
import { sessionPolicyFor } from "@/lib/session-policy";

/**
 * Better Auth: username + password, database sessions, no public sign-up.
 * Accounts are created by Admin only (and by scripts/create-admin.ts once).
 * Session lifetime by role (Admin 8h, Teacher 24h, Student 30d) is applied in
 * src/lib/session-policy.ts when the session is created at login.
 */
export const auth = betterAuth({
  appName: "School Management System",
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.BETTER_AUTH_URL, env.NEXT_PUBLIC_APP_URL],

  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.users,
      account: schema.accounts,
      session: schema.sessions,
      verification: schema.verifications,
    },
  }),

  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: MIN_LENGTH.student,
    maxPasswordLength: MAX_LENGTH,
    revokeSessionsOnPasswordReset: true,
  },

  user: {
    additionalFields: {
      roleId: { type: "string", required: true, input: false },
      status: { type: "string", required: false, input: false, defaultValue: "active" },
      mustChangePassword: {
        type: "boolean",
        required: false,
        input: false,
        defaultValue: true,
      },
    },
  },

  session: {
    expiresIn: 60 * 60 * 8,
    updateAge: 60 * 15,
    // Cookie cache stays off: status/permissions are re-read from the database
    // on every request so a suspension or revocation applies on the next click.
    cookieCache: { enabled: false },
  },

  rateLimit: {
    enabled: true,
    customStorage: databaseRateLimitStorage,
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/username": { window: 15 * 60, max: 10 },
      "/change-password": { window: 15 * 60, max: 10 },
    },
  },

  advanced: {
    database: { generateId: "uuid" },
    useSecureCookies: env.NODE_ENV === "production",
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
    ipAddress: {
      // Vercel sets and overwrites this header; ignored by clients in production.
      ipAddressHeaders: ["x-forwarded-for", "x-real-ip"],
    },
  },

  databaseHooks: {
    session: {
      create: {
        // Role-based lifetime (Admin 8h, Teacher 24h, Student 30d); refuse
        // suspended or archived accounts even if the password was right.
        before: async (session) => {
          const policy = await sessionPolicyFor(session.userId);
          if (!policy) return false;
          return {
            data: { ...session, expiresAt: new Date(Date.now() + policy.ttlMs) },
          };
        },
      },
    },
  },

  plugins: [
    username({
      minUsernameLength: 3,
      maxUsernameLength: 40,
      usernameValidator: (value) => /^[a-zA-Z0-9._-]+$/.test(value),
    }),
    nextCookies(), // must be last
  ],
});

export type Auth = typeof auth;
