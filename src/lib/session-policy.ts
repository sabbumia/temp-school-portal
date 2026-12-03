import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { roles, users } from "@/db/schema";

const HOUR = 60 * 60 * 1000;

/** Session lifetime by role (blueprint 8.1). */
export const SESSION_TTL_MS = {
  admin: 8 * HOUR,
  teacher: 24 * HOUR,
  student: 30 * 24 * HOUR,
} as const;

/** "Shared computer" at login shortens any session to 8 hours. */
export const SHARED_COMPUTER_TTL_MS = 8 * HOUR;

/**
 * Returns the session policy for a user, or null when the account may not
 * sign in (missing, deleted, suspended, archived or temporarily locked).
 */
export async function sessionPolicyFor(
  userId: string,
): Promise<{ ttlMs: number; role: keyof typeof SESSION_TTL_MS } | null> {
  const [row] = await db
    .select({
      status: users.status,
      lockedUntil: users.lockedUntil,
      role: roles.key,
    })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);

  if (!row || row.status !== "active") return null;
  if (row.lockedUntil && row.lockedUntil.getTime() > Date.now()) return null;
  if (row.role !== "admin" && row.role !== "teacher" && row.role !== "student") {
    return null;
  }
  return { ttlMs: SESSION_TTL_MS[row.role], role: row.role };
}
