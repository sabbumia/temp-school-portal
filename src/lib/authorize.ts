import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { permissions, rolePermissions, userPermissions } from "@/db/schema";
import type { CurrentUser } from "@/lib/current-user";
import { ALWAYS_ON, PERMISSION_KEYS, isGrantableTo, type PermissionKey } from "@/lib/permissions";

/**
 * Effective permissions, evaluated as: explicit deny, then explicit grant,
 * then role default. Admin holds everything (wildcard) and cannot be reduced.
 * Loaded from the database per request (cached for that request only).
 */
export const loadEffectivePermissions = cache(
  async (userId: string, roleId: string, role: string): Promise<ReadonlySet<PermissionKey>> => {
    if (role === "admin") return new Set(PERMISSION_KEYS);

    const [roleRows, overrideRows] = await Promise.all([
      db
        .select({ key: permissions.key })
        .from(rolePermissions)
        .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
        .where(eq(rolePermissions.roleId, roleId)),
      db
        .select({ key: permissions.key, effect: userPermissions.effect })
        .from(userPermissions)
        .innerJoin(permissions, eq(permissions.id, userPermissions.permissionId))
        .where(eq(userPermissions.userId, userId)),
    ]);

    const known = new Set<string>(PERMISSION_KEYS);
    const result = new Set<PermissionKey>();
    for (const r of roleRows) if (known.has(r.key)) result.add(r.key as PermissionKey);
    for (const o of overrideRows) {
      if (!known.has(o.key)) continue;
      if (o.effect === "grant") result.add(o.key as PermissionKey);
    }
    for (const o of overrideRows) {
      if (o.effect === "deny") result.delete(o.key as PermissionKey);
    }
    // Defense in depth: even a bad row in the database cannot exceed the guardrails,
    // and the baseline permissions can never be taken away.
    if (role === "student" || role === "teacher") {
      for (const k of [...result]) if (!isGrantableTo(role, k)) result.delete(k);
      for (const k of ALWAYS_ON) result.add(k);
    }
    return result;
  },
);

/** The user's whole effective permission set, for filtering menus and buttons. */
export async function effectivePermissions(user: CurrentUser): Promise<ReadonlySet<PermissionKey>> {
  return loadEffectivePermissions(user.id, user.roleId, user.role);
}

export async function can(user: CurrentUser, permission: PermissionKey): Promise<boolean> {
  const set = await loadEffectivePermissions(user.id, user.roleId, user.role);
  return set.has(permission);
}
