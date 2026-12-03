import "server-only";
import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import type { Tx } from "@/db/client";
import { accounts, roles, sessions, users } from "@/db/schema";
import { AppError } from "@/lib/action-result";
import { generateTemporaryPassword } from "@/lib/password-policy";
import type { RoleKey } from "@/lib/permissions";

/**
 * Account service (blueprint 6.2, 8.1). Shared by the Admin screens now and by
 * student/teacher creation in Phase 3. Every function takes a transaction so the
 * caller can audit in the same unit of work. Passwords are generated here,
 * hashed here, and returned ONCE to the caller; they are never stored in clear.
 */

export const USERNAME_PATTERN = /^[a-z0-9._-]{3,40}$/;

/** Staff must meet the 12-character minimum, students the 8-character one. */
export function temporaryPasswordFor(role: RoleKey): string {
  return generateTemporaryPassword(role === "student" ? 10 : 14);
}

function isUniqueViolation(error: unknown): boolean {
  let e: unknown = error;
  for (let i = 0; i < 4 && e; i++) {
    if (typeof e === "object" && (e as { code?: unknown }).code === "23505") return true;
    e = (e as { cause?: unknown }).cause;
  }
  return false;
}

export interface PreparedCredential {
  temporaryPassword: string;
  passwordHash: string;
}

/**
 * Generates and hashes temporary passwords ahead of time, a few at a time, so a
 * bulk import does not hash hundreds of passwords one after another while a
 * transaction waits.
 */
export async function prepareCredentials(role: RoleKey, count: number, concurrency = 6): Promise<PreparedCredential[]> {
  const out: PreparedCredential[] = [];
  for (let i = 0; i < count; i += concurrency) {
    const batch = await Promise.all(
      Array.from({ length: Math.min(concurrency, count - i) }, async () => {
        const temporaryPassword = temporaryPasswordFor(role);
        return { temporaryPassword, passwordHash: await hashPassword(temporaryPassword) };
      }),
    );
    out.push(...batch);
  }
  return out;
}

export interface NewAccount {
  name: string;
  username: string;
  role: RoleKey;
  email?: string | null;
  createdBy: string | null;
  /** Pre-hashed credential from prepareCredentials (bulk imports). */
  credential?: PreparedCredential;
}

export async function createAccount(tx: Tx, input: NewAccount) {
  const username = input.username.trim().toLowerCase();
  if (!USERNAME_PATTERN.test(username)) {
    throw new AppError("VALIDATION", "Username must be 3-40 characters: letters, digits, dot, dash or underscore.", {
      username: ["Use 3-40 letters, digits, dot, dash or underscore."],
    });
  }

  const [role] = await tx.select({ id: roles.id }).from(roles).where(eq(roles.key, input.role));
  if (!role) throw new AppError("INTERNAL", "Role is not configured.");

  const taken = await tx.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
  if (taken.length > 0) {
    throw new AppError("CONFLICT", "That username is already taken.", { username: ["That username is already taken."] });
  }
  const email = input.email?.trim() || null;
  if (email) {
    const emailTaken = await tx.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (emailTaken.length > 0) {
      throw new AppError("CONFLICT", "That email is already in use.", { email: ["That email is already in use."] });
    }
  }

  const temporaryPassword = input.credential?.temporaryPassword ?? temporaryPasswordFor(input.role);
  const passwordHash = input.credential?.passwordHash ?? (await hashPassword(temporaryPassword));

  try {
    const [user] = await tx
      .insert(users)
      .values({
        name: input.name.trim(),
        username,
        displayUsername: username,
        email,
        roleId: role.id,
        status: "active",
        mustChangePassword: true,
        emailVerified: false,
        createdBy: input.createdBy,
      })
      .returning({ id: users.id });

    await tx.insert(accounts).values({
      userId: user.id,
      accountId: user.id,
      providerId: "credential",
      password: passwordHash,
    });
    return { id: user.id, username, temporaryPassword };
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError("CONFLICT", "That username or email is already in use.");
    }
    throw error;
  }
}

/**
 * Creates many accounts with a handful of queries (bulk import). Usernames must
 * already be unique within the batch; any clash with an existing user fails the
 * whole batch so nothing is half-created.
 */
export async function createAccounts(
  tx: Tx,
  role: RoleKey,
  createdBy: string | null,
  inputs: { name: string; username: string; credential: PreparedCredential }[],
): Promise<{ id: string; username: string; temporaryPassword: string }[]> {
  if (inputs.length === 0) return [];
  const [roleRow] = await tx.select({ id: roles.id }).from(roles).where(eq(roles.key, role));
  if (!roleRow) throw new AppError("INTERNAL", "Role is not configured.");

  const usernames = inputs.map((i) => i.username.trim().toLowerCase());
  for (const u of usernames) {
    if (!USERNAME_PATTERN.test(u)) throw new AppError("VALIDATION", `"${u}" is not a valid username.`);
  }
  if (new Set(usernames).size !== usernames.length) throw new AppError("CONFLICT", "Two accounts would get the same username.");
  const taken = await tx.select({ username: users.username }).from(users).where(inArray(users.username, usernames));
  if (taken.length > 0) throw new AppError("CONFLICT", `Username "${taken[0].username}" is already taken.`);

  const created = await tx
    .insert(users)
    .values(
      inputs.map((input, i) => ({
        name: input.name.trim(),
        username: usernames[i],
        displayUsername: usernames[i],
        roleId: roleRow.id,
        status: "active",
        mustChangePassword: true,
        emailVerified: false,
        createdBy,
      })),
    )
    .returning({ id: users.id, username: users.username });

  await tx.insert(accounts).values(
    created.map((u) => ({
      userId: u.id,
      accountId: u.id,
      providerId: "credential",
      password: inputs[usernames.indexOf(u.username)].credential.passwordHash,
    })),
  );
  return created.map((u) => ({
    id: u.id,
    username: u.username,
    temporaryPassword: inputs[usernames.indexOf(u.username)].credential.temporaryPassword,
  }));
}

async function loadTarget(tx: Tx, userId: string) {
  const [row] = await tx
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      status: users.status,
      role: roles.key,
    })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .for("update", { of: users });
  if (!row) throw new AppError("NOT_FOUND", "That user does not exist.");
  return row;
}

/**
 * Locks every OTHER active Admin row, then refuses when there is none. The lock
 * makes two simultaneous "suspend the other admin" requests queue up instead of
 * both succeeding and leaving nobody able to sign in.
 */
async function assertNotLastActiveAdmin(tx: Tx, targetId: string) {
  const [adminRole] = await tx.select({ id: roles.id }).from(roles).where(eq(roles.key, "admin"));
  const others = await tx
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.roleId, adminRole.id),
        eq(users.status, "active"),
        isNull(users.deletedAt),
        ne(users.id, targetId),
      ),
    )
    .for("update");
  if (others.length === 0) {
    throw new AppError("INVALID_STATE", "You cannot suspend or demote the last active Admin.");
  }
}

export async function resetPassword(tx: Tx, userId: string) {
  const target = await loadTarget(tx, userId);
  const temporaryPassword = temporaryPasswordFor(target.role as RoleKey);
  const passwordHash = await hashPassword(temporaryPassword);

  const updated = await tx
    .update(accounts)
    .set({ password: passwordHash })
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "credential")))
    .returning({ id: accounts.id });
  if (updated.length === 0) throw new AppError("NOT_FOUND", "That user has no password login.");

  await tx
    .update(users)
    .set({ mustChangePassword: true, passwordChangedAt: null, lockedUntil: null })
    .where(eq(users.id, userId));
  // Every device is signed out: the old password may be in the wrong hands.
  await tx.delete(sessions).where(eq(sessions.userId, userId));

  return { target, temporaryPassword };
}

export async function suspendUser(tx: Tx, userId: string, actingUserId: string) {
  const target = await loadTarget(tx, userId);
  if (target.id === actingUserId) {
    throw new AppError("INVALID_STATE", "You cannot suspend your own account.");
  }
  if (target.status === "suspended") {
    throw new AppError("INVALID_STATE", "That account is already suspended.");
  }
  if (target.role === "admin") await assertNotLastActiveAdmin(tx, target.id);

  await tx.update(users).set({ status: "suspended" }).where(eq(users.id, userId));
  await tx.delete(sessions).where(eq(sessions.userId, userId));
  return target;
}

export async function reactivateUser(tx: Tx, userId: string) {
  const target = await loadTarget(tx, userId);
  if (target.status !== "suspended") {
    throw new AppError("INVALID_STATE", "Only suspended accounts can be reactivated.");
  }
  await tx.update(users).set({ status: "active", lockedUntil: null }).where(eq(users.id, userId));
  return target;
}

