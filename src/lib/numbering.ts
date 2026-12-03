import "server-only";
import { sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";

/**
 * Gap-free numbering (blueprint 6.10). `next_sequence_value()` is a database
 * function that increments a counter row; because it runs inside the caller's
 * transaction, a rolled-back admission gives its number back. Never call this
 * from a dry run: a committed call burns the number.
 */
export async function reserveSequence(tx: DbOrTx, key: string, count: number): Promise<number[]> {
  if (!Number.isInteger(count) || count < 0) throw new Error("count must be a non-negative integer");
  if (count === 0) return [];
  const res = await tx.execute(
    sql`select next_sequence_value(${key}) as v from generate_series(1, ${count}::int)`,
  );
  const values = (res.rows as { v: string | number }[]).map((r) => Number(r.v)).sort((a, b) => a - b);
  if (values.length !== count) throw new Error("Could not reserve the requested numbers");
  return values;
}
