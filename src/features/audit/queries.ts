import "server-only";
import { and, count, desc, eq, gte, ilike, lt, or, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { activityLogs } from "@/db/schema";
import { likePattern, type ListParams } from "@/lib/list-params";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Read-only. Nothing in the app writes to or deletes from this table except the audit writer. */
export async function listAudit(params: ListParams, range: { from?: string; to?: string }) {
  const conditions: (SQL | undefined)[] = [];
  if (params.filters.module) conditions.push(eq(activityLogs.module, params.filters.module));
  if (params.filters.role) conditions.push(eq(activityLogs.actorRole, params.filters.role));
  if (range.from && DATE.test(range.from)) conditions.push(gte(activityLogs.occurredAt, new Date(`${range.from}T00:00:00+06:00`)));
  if (range.to && DATE.test(range.to)) {
    const end = new Date(`${range.to}T00:00:00+06:00`);
    end.setDate(end.getDate() + 1);
    conditions.push(lt(activityLogs.occurredAt, end));
  }
  if (params.q) {
    const pattern = likePattern(params.q);
    conditions.push(
      or(
        ilike(activityLogs.actorUsername, pattern),
        ilike(activityLogs.action, pattern),
        ilike(activityLogs.summary, pattern),
        ilike(activityLogs.recordId, pattern),
      ),
    );
  }
  const where = and(...conditions);

  const [rows, total] = await Promise.all([
    db
      .select({
        id: activityLogs.id,
        occurredAt: activityLogs.occurredAt,
        actorUsername: activityLogs.actorUsername,
        actorRole: activityLogs.actorRole,
        action: activityLogs.action,
        module: activityLogs.module,
        recordType: activityLogs.recordType,
        recordId: activityLogs.recordId,
        summary: activityLogs.summary,
        oldData: activityLogs.oldData,
        newData: activityLogs.newData,
        ipAddress: activityLogs.ipAddress,
        metadata: activityLogs.metadata,
      })
      .from(activityLogs)
      .where(where)
      .orderBy(desc(activityLogs.id))
      .limit(params.size)
      .offset(params.offset),
    db.select({ n: count() }).from(activityLogs).where(where),
  ]);
  return { rows, total: total[0].n };
}
