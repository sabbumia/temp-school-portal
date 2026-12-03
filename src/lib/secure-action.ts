import "server-only";
import { z } from "zod";
import { db, type Tx } from "@/db/client";
import { fail, AppError, ok, type ActionResult } from "@/lib/action-result";
import { writeAudit, type AuditContext, type AuditEntry } from "@/lib/audit";
import { can } from "@/lib/authorize";
import { getCurrentUser, type CurrentUser } from "@/lib/current-user";
import type { PermissionKey } from "@/lib/permissions";
import { databaseRateLimitStorage } from "@/lib/rate-limit-storage";
import { getRequestInfo } from "@/lib/request-context";

/**
 * secureAction: the ONLY way to define a Server Action (blueprint section 8).
 * Order: session -> active account -> forced password change -> permission ->
 * rate limit -> Zod parse -> transaction -> audit (same transaction) -> error mapping.
 *
 * The handler receives a transaction. Anything it audits via `audit()` is written
 * in that same transaction, so a failed audit rolls the business change back.
 */

export interface ActionContext {
  user: CurrentUser;
  tx: Tx;
  /** Writes an audit row inside the business transaction. */
  audit: (entry: AuditEntry) => Promise<void>;
  auditContext: AuditContext;
}

export interface SecureActionOptions<S extends z.ZodType, R> {
  /** Permission key from the catalogue, or null for "any signed-in user" (e.g. change own password). */
  permission: PermissionKey | null;
  schema: S;
  handler: (input: z.output<S>, ctx: ActionContext) => Promise<R>;
  /** Max calls per minute per user for this action. Default 60. */
  rateLimitPerMinute?: number;
  /** Allow a user who must change their password (only the change-password action). */
  allowPasswordChangePending?: boolean;
}

export function secureAction<S extends z.ZodType, R>(
  name: string,
  options: SecureActionOptions<S, R>,
): (input: z.input<S>) => Promise<ActionResult<R>> {
  return async (rawInput) => {
    try {
      const user = await getCurrentUser();
      if (!user) return fail("UNAUTHENTICATED", "Please sign in to continue.");

      if (user.mustChangePassword && !options.allowPasswordChangePending) {
        return fail("PASSWORD_CHANGE_REQUIRED", "You must change your password first.");
      }

      if (options.permission && !(await can(user, options.permission))) {
        return fail("FORBIDDEN", "You do not have permission to do that.");
      }

      const limit = options.rateLimitPerMinute ?? 60;
      const rl = await databaseRateLimitStorage.consume(`act:${name}:${user.id}`, {
        window: 60,
        max: limit,
      });
      if (!rl.allowed) {
        return fail("RATE_LIMITED", `Too many requests. Try again in ${rl.retryAfter ?? 60}s.`);
      }

      const parsed = options.schema.safeParse(rawInput);
      if (!parsed.success) {
        const flat = z.flattenError(parsed.error);
        return fail("VALIDATION", "Please correct the highlighted fields.", flat.fieldErrors as Record<string, string[]>);
      }

      const info = await getRequestInfo();
      const auditContext: AuditContext = {
        actor: { userId: user.id, username: user.username, role: user.role },
        ipAddress: info.ipAddress,
        userAgent: info.userAgent,
        requestId: info.requestId,
        sessionId: user.sessionId,
      };

      const data = await db.transaction(async (tx) =>
        options.handler(parsed.data, {
          user,
          tx,
          auditContext,
          audit: (entry) => writeAudit(tx, auditContext, entry),
        }),
      );
      return ok(data);
    } catch (error) {
      if (error instanceof AppError) {
        return fail(error.code, error.message, error.fieldErrors);
      }
      if (isNextControlFlow(error)) throw error;
      // Never leak internals to the client; log with the action name for debugging.
      console.error(`[secureAction:${name}]`, error);
      return fail("INTERNAL", "Something went wrong. Please try again.");
    }
  };
}

/** redirect() / notFound() throw special errors that must propagate. */
function isNextControlFlow(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const digest = (error as { digest?: unknown }).digest;
  return (
    typeof digest === "string" &&
    (digest.startsWith("NEXT_REDIRECT") || digest.startsWith("NEXT_HTTP_ERROR_FALLBACK"))
  );
}
