import "server-only";
import { redirect } from "next/navigation";
import { can } from "@/lib/authorize";
import { getCurrentUser, type CurrentUser } from "@/lib/current-user";
import { ROLE_HOME } from "@/lib/home";
import type { PermissionKey, RoleKey } from "@/lib/permissions";

/**
 * Data-access guards. Call one at the TOP of every page and of every function
 * that reads protected data. A layout guard is not enough: layouts and pages
 * render in parallel and the redirect arrives after streaming has begun, so the
 * page body could otherwise still be produced for a signed-out user.
 */

/** Signed in, active, and past the forced password change. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect("/change-password");
  return user;
}

/**
 * Signed in AND holding the given role (and, optionally, a permission).
 * A user with the wrong role is sent to their own home, not shown a blank page.
 */
export async function requireRole(role: RoleKey, permission?: PermissionKey): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== role) redirect(ROLE_HOME[user.role]);
  if (permission && !(await can(user, permission))) redirect("/forbidden");
  return user;
}

/** Same as requireUser, plus a permission check. Unauthorised users get a 403 page. */
export async function requirePermission(permission: PermissionKey): Promise<CurrentUser> {
  const user = await requireUser();
  if (!(await can(user, permission))) redirect("/forbidden");
  return user;
}
