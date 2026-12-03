import "server-only";
import { and, asc, eq, ilike, isNull, or } from "drizzle-orm";
import { db } from "@/db/client";
import { permissions, rolePermissions, roles, userPermissions, users } from "@/db/schema";
import { isPermissionKey, type PermissionKey } from "@/lib/permissions";

/** Default permission keys currently stored for a role. */
export async function getStoredRoleDefaults(role: "teacher" | "student"): Promise<Set<PermissionKey>> {
  const rows = await db
    .select({ key: permissions.key })
    .from(rolePermissions)
    .innerJoin(roles, eq(roles.id, rolePermissions.roleId))
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(eq(roles.key, role));
  return new Set(rows.map((r) => r.key).filter(isPermissionKey));
}

export async function getUserOverrides(userId: string) {
  const rows = await db
    .select({
      key: permissions.key,
      effect: userPermissions.effect,
      reason: userPermissions.reason,
      updatedAt: userPermissions.updatedAt,
      grantedBy: users.username,
    })
    .from(userPermissions)
    .innerJoin(permissions, eq(permissions.id, userPermissions.permissionId))
    .leftJoin(users, eq(users.id, userPermissions.grantedBy))
    .where(eq(userPermissions.userId, userId))
    .orderBy(asc(permissions.key));
  return rows.filter((r) => isPermissionKey(r.key));
}

export async function getPermissionTarget(userId: string) {
  const [row] = await db
    .select({ id: users.id, name: users.name, username: users.username, role: roles.key, status: users.status })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);
  return row ?? null;
}

/** Teachers and students an Admin can pick to review overrides for. */
export async function searchPermissionTargets(q: string) {
  const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  return db
    .select({ id: users.id, name: users.name, username: users.username, role: roles.key })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(
      and(
        isNull(users.deletedAt),
        or(eq(roles.key, "teacher"), eq(roles.key, "student")),
        q ? or(ilike(users.name, pattern), ilike(users.username, pattern)) : undefined,
      ),
    )
    .orderBy(asc(users.name))
    .limit(20);
}
