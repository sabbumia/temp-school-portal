import "server-only";
import { pool } from "@/db/client";

/**
 * Atomic, database-backed rate limit storage for Better Auth, on the
 * blueprint's `rate_limits` table (key PK, count, last_request_at in ms).
 *
 * One upsert both resets an elapsed window and counts the request, so
 * concurrent requests cannot all pass a stale read. The count keeps rising
 * inside a window; a request is allowed while count <= max. The window is
 * anchored at its first request, so blocked requests never extend it.
 */
export const databaseRateLimitStorage = {
  /** Same operation, reusable for Server Actions (key such as "act:marks.enter:<userId>"). */
  async consume(
    key: string,
    rule: { window: number; max: number },
  ): Promise<{ allowed: boolean; retryAfter: number | null }> {
    const now = Date.now();
    const windowMs = rule.window * 1000;

    const { rows } = await pool.query<{ count: number; last_request_at: string }>(
      `insert into rate_limits (key, count, last_request_at)
       values ($1, 1, $2)
       on conflict (key) do update set
         count = case
           when rate_limits.last_request_at + $3 <= $2 then 1
           else rate_limits.count + 1
         end,
         last_request_at = case
           when rate_limits.last_request_at + $3 <= $2 then $2
           else rate_limits.last_request_at
         end
       returning count, last_request_at`,
      [key, now, windowMs],
    );

    const row = rows[0];
    if (row.count <= rule.max) return { allowed: true, retryAfter: null };

    const retryAfterMs = Number(row.last_request_at) + windowMs - now;
    return { allowed: false, retryAfter: Math.max(1, Math.ceil(retryAfterMs / 1000)) };
  },

  /** Read-only: current count inside the active window (0 when expired or absent). */
  async peek(key: string, windowSec: number): Promise<{ count: number; retryAfter: number }> {
    const { rows } = await pool.query<{ count: number; last_request_at: string }>(
      `select count, last_request_at from rate_limits where key = $1`,
      [key],
    );
    const row = rows[0];
    if (!row) return { count: 0, retryAfter: 0 };
    const remainingMs = Number(row.last_request_at) + windowSec * 1000 - Date.now();
    if (remainingMs <= 0) return { count: 0, retryAfter: 0 };
    return { count: row.count, retryAfter: Math.ceil(remainingMs / 1000) };
  },

  /** Clears a key (for example after a successful login). */
  async reset(key: string): Promise<void> {
    await pool.query(`delete from rate_limits where key = $1`, [key]);
  },
};
