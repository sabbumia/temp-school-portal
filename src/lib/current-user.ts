import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { and, eq, isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db/client";
import { roles, users } from "@/db/schema";
import type { RoleKey } from "@/lib/permissions";

export interface CurrentUser {
  id: string;
  name: string;
  username: string;
  role: RoleKey;
  roleId: string;
  mustChangePassword: boolean;
  sessionId: string;
}

/**
 * Loads the signed-in user. Status, role and must-change-password are read from
 * the database on every request (never from the cookie), so a suspension or a
 * role change takes effect on the next click. Memoised per request only.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;

  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      status: users.status,
      mustChangePassword: users.mustChangePassword,
      lockedUntil: users.lockedUntil,
      roleId: users.roleId,
      role: roles.key,
    })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(and(eq(users.id, session.user.id), isNull(users.deletedAt)))
    .limit(1);

  if (!row || row.status !== "active") return null;
  if (row.lockedUntil && row.lockedUntil.getTime() > Date.now()) return null;
  if (row.role !== "admin" && row.role !== "teacher" && row.role !== "student") {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    username: row.username,
    role: row.role,
    roleId: row.roleId,
    mustChangePassword: row.mustChangePassword,
    sessionId: session.session.id,
  };
});
