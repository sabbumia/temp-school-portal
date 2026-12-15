import "server-only";
import { z } from "zod";
import { AppError } from "@/lib/action-result";
import { can } from "@/lib/authorize";
import { getCurrentUser, type CurrentUser } from "@/lib/current-user";
import type { PermissionKey } from "@/lib/permissions";
import { databaseRateLimitStorage } from "@/lib/rate-limit-storage";

/**
 * secureQuery: the ONLY way to expose a read to a Client Component.
 *
 * A `"use server"` export is a public HTTP endpoint. Anyone can POST to it with
 * any argument, so a bare query function behind that boundary would hand the
 * whole table to an anonymous caller. This wrapper applies the same gate as
 * secureAction — session, forced password change, permission, rate limit, Zod
 * parse — but skips the transaction and audit row that only writes need.
 *
 * Reads are not audited: the audit log records changes, and a row per dropdown
 * fetch would bury the entries that matter.
 *
 * On failure it THROWS rather than returning a result union. Callers are
 * interactive reads (dropdowns, searches, drill-downs) whose failure path is an
 * error boundary, not a field-level message.
 */
export interface SecureQueryOptions<S extends z.ZodType, R> {
  /** Permission key from the catalogue, or null for "any signed-in user". */
  permission: PermissionKey | null;
  schema: S;
  handler: (input: z.output<S>, user: CurrentUser) => Promise<R>;
  /** Max calls per minute per user. Reads are cheap, so the default is generous. */
  rateLimitPerMinute?: number;
}

export function secureQuery<S extends z.ZodType, R>(
  name: string,
  options: SecureQueryOptions<S, R>,
): (input: z.input<S>) => Promise<R> {
  return async (rawInput) => {
    const user = await getCurrentUser();
    if (!user) throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");

    if (user.mustChangePassword) {
      throw new AppError("PASSWORD_CHANGE_REQUIRED", "You must change your password first.");
    }

    if (options.permission && !(await can(user, options.permission))) {
      throw new AppError("FORBIDDEN", "You do not have permission to do that.");
    }

    const limit = options.rateLimitPerMinute ?? 120;
    const rl = await databaseRateLimitStorage.consume(`qry:${name}:${user.id}`, {
      window: 60,
      max: limit,
    });
    if (!rl.allowed) {
      throw new AppError("RATE_LIMITED", `Too many requests. Try again in ${rl.retryAfter ?? 60}s.`);
    }

    const parsed = options.schema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError("VALIDATION", "Invalid request.");
    }

    return options.handler(parsed.data, user);
  };
}
