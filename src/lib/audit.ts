import type { DbOrTx } from "@/db/client";
import { activityLogs } from "@/db/schema";

/**
 * Audit writer (blueprint 8.3 / 8.4). Call it INSIDE the business transaction:
 * if the audit insert fails, the business change rolls back. The hash chain
 * (prev_hash / row_hash) is computed by a database trigger, never by the app.
 */

export interface AuditActor {
  userId: string | null;
  username: string | null;
  role: string | null;
}

export interface AuditContext {
  actor: AuditActor;
  ipAddress?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
  sessionId?: string | null;
}

export interface AuditEntry {
  action: string;
  module: string;
  recordType?: string;
  recordId?: string;
  summary?: string;
  oldData?: unknown;
  newData?: unknown;
  metadata?: Record<string, unknown>;
}

const SECRET_KEY = /(pass(word)?|hash|token|secret|session_?id|authorization|cookie)/i;
const MASK_KEY = /(national_?id|birth_?registration)/i;

function maskLast4(value: string): string {
  return value.length <= 4 ? "****" : `${"*".repeat(value.length - 4)}${value.slice(-4)}`;
}

/** Removes secrets and masks national ID / birth registration numbers. */
export function redact(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (depth > 6) return "[truncated]";
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEY.test(k)) continue;
      if (MASK_KEY.test(k) && typeof v === "string") out[k] = maskLast4(v);
      else out[k] = redact(v, depth + 1);
    }
    return out;
  }
  return value;
}

/** Returns only the fields that changed, as { before, after }. */
export function diffFields(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): { before: Record<string, unknown>; after: Record<string, unknown> } {
  const b: Record<string, unknown> = {};
  const a: Record<string, unknown> = {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      b[key] = before[key];
      a[key] = after[key];
    }
  }
  return { before: b, after: a };
}

export async function writeAudit(
  tx: DbOrTx,
  ctx: AuditContext,
  entry: AuditEntry,
): Promise<void> {
  await tx.insert(activityLogs).values({
    actorUserId: ctx.actor.userId,
    actorUsername: ctx.actor.username,
    actorRole: ctx.actor.role,
    action: entry.action,
    module: entry.module,
    recordType: entry.recordType ?? null,
    recordId: entry.recordId ?? null,
    summary: entry.summary ?? null,
    oldData: entry.oldData === undefined ? null : redact(entry.oldData),
    newData: entry.newData === undefined ? null : redact(entry.newData),
    ipAddress: ctx.ipAddress ?? null,
    userAgent: ctx.userAgent?.slice(0, 400) ?? null,
    requestId: ctx.requestId ?? null,
    sessionId: ctx.sessionId ?? null,
    metadata: entry.metadata ? (redact(entry.metadata) as Record<string, unknown>) : null,
  });
}
