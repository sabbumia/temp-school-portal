import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { permissions, rolePermissions, roles, userPermissions, users } from "@/db/schema";
import { AppError } from "@/lib/action-result";
import {
  ALWAYS_ON,
  PERMISSIONS,
  defaultPermissionsFor,
  isGrantableTo,
  isPermissionKey,
  type PermissionKey,
  type RoleKey,
} from "@/lib/permissions";

/**
 * Role defaults and per-user overrides (blueprint 8.2). The server re-checks
 * every guardrail: the form only offers allowed boxes, but a forged request for
 * "students.promote on a student" must still fail here.
 */

async function permissionIdMap(tx: Tx): Promise<Map<string, string>> {
  const rows = await tx.select({ id: permissions.id, key: permissions.key }).from(permissions);
  return new Map(rows.map((r) => [r.key, r.id]));
}

export async function getRoleDefaults(tx: Tx, role: RoleKey): Promise<Set<PermissionKey>> {
  const rows = await tx
    .select({ key: permissions.key })
    .from(rolePermissions)
    .innerJoin(roles, eq(roles.id, rolePermissions.roleId))
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(eq(roles.key, role));
  return new Set(rows.map((r) => r.key).filter(isPermissionKey));
}

/** Replaces the default permission set of the Teacher or Student role. Returns what changed. */
export async function setRoleDefaults(tx: Tx, role: "teacher" | "student", requested: string[]) {
  const keys = [...new Set(requested)];
  for (const key of keys) {
    if (!isPermissionKey(key)) throw new AppError("VALIDATION", `Unknown permission "${key}".`);
    if (!isGrantableTo(role, key)) {
      throw new AppError("VALIDATION", `"${key}" cannot be given to the ${role} role.`);
    }
  }
  // The baseline always stays on, whatever the request says.
  const wanted = new Set<PermissionKey>([...(keys as PermissionKey[]), ...ALWAYS_ON]);

  const [roleRow] = await tx.select({ id: roles.id }).from(roles).where(eq(roles.key, role));
  if (!roleRow) throw new AppError("INTERNAL", "Role is not configured.");
  const ids = await permissionIdMap(tx);

  const before = await getRoleDefaults(tx, role);
  const added = [...wanted].filter((k) => !before.has(k));
  const removed = [...before].filter((k) => !wanted.has(k));

  if (removed.length > 0) {
    await tx
      .delete(rolePermissions)
      .where(
        and(
          eq(rolePermissions.roleId, roleRow.id),
          inArray(
            rolePermissions.permissionId,
            removed.map((k) => ids.get(k)!),
          ),
        ),
      );
  }
  if (added.length > 0) {
    await tx
      .insert(rolePermissions)
      .values(added.map((k) => ({ roleId: roleRow.id, permissionId: ids.get(k)! })))
      .onConflictDoNothing();
  }
  return { added, removed };
}

/** Puts a role back to the permissions shipped with the system. */
export async function resetRoleDefaults(tx: Tx, role: "teacher" | "student") {
  return setRoleDefaults(tx, role, defaultPermissionsFor(role));
}

async function loadTargetUser(tx: Tx, userId: string) {
  const [row] = await tx
    .select({ id: users.id, username: users.username, role: roles.key })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(eq(users.id, userId));
  if (!row) throw new AppError("NOT_FOUND", "That user does not exist.");
  return row;
}

export async function setUserOverride(
  tx: Tx,
  input: { userId: string; permission: string; effect: "grant" | "deny"; reason: string; grantedBy: string },
) {
  const target = await loadTargetUser(tx, input.userId);
  if (target.role === "admin") {
    throw new AppError("INVALID_STATE", "Admin permissions cannot be changed.");
  }
  const role = target.role as "teacher" | "student";
  if (!isPermissionKey(input.permission)) {
    throw new AppError("VALIDATION", "Unknown permission.");
  }
  const key = input.permission;
  if (ALWAYS_ON.includes(key)) {
    throw new AppError("INVALID_STATE", "This baseline permission cannot be overridden.");
  }
  // Only a GRANT is limited by the guardrails; denying is always allowed.
  if (input.effect === "grant" && !isGrantableTo(role, key)) {
    throw new AppError("VALIDATION", `"${key}" cannot be granted to a ${role}.`);
  }

  const ids = await permissionIdMap(tx);
  const permissionId = ids.get(key);
  if (!permissionId) throw new AppError("VALIDATION", "Unknown permission.");

  const [previous] = await tx
    .select({ effect: userPermissions.effect })
    .from(userPermissions)
    .where(and(eq(userPermissions.userId, input.userId), eq(userPermissions.permissionId, permissionId)));

  await tx
    .insert(userPermissions)
    .values({
      userId: input.userId,
      permissionId,
      effect: input.effect,
      reason: input.reason,
      grantedBy: input.grantedBy,
    })
    .onConflictDoUpdate({
      target: [userPermissions.userId, userPermissions.permissionId],
      set: { effect: input.effect, reason: input.reason, grantedBy: input.grantedBy },
    });

  return { target, key, previous: previous?.effect ?? null };
}

export async function clearUserOverride(tx: Tx, input: { userId: string; permission: string }) {
  const target = await loadTargetUser(tx, input.userId);
  if (!isPermissionKey(input.permission)) throw new AppError("VALIDATION", "Unknown permission.");
  const ids = await permissionIdMap(tx);
  const permissionId = ids.get(input.permission);
  if (!permissionId) throw new AppError("VALIDATION", "Unknown permission.");

  const removed = await tx
    .delete(userPermissions)
    .where(and(eq(userPermissions.userId, input.userId), eq(userPermissions.permissionId, permissionId)))
    .returning({ effect: userPermissions.effect });
  if (removed.length === 0) throw new AppError("NOT_FOUND", "That override does not exist.");
  return { target, key: input.permission, previous: removed[0].effect };
}

export const PERMISSION_MODULES = Array.from(new Set(PERMISSIONS.map((p) => p.module)));
