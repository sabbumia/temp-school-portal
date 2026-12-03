import "./_load-env";
import { and, eq } from "drizzle-orm";
import { db, pool } from "../src/db/client";
import { roles, users } from "../src/db/schema";
import { AppError } from "../src/lib/action-result";
import { loadEffectivePermissions } from "../src/lib/authorize";
import { base, check } from "./_test-fixtures";

export { base, check, tag } from "./_test-fixtures";

/** Thrown on purpose to roll a transaction back after the assertions inside it ran. */
export class Rollback extends Error {}

export async function inRolledBackTx(run: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<void>) {
  try {
    await db.transaction(async (tx) => {
      await run(tx);
      throw new Rollback();
    });
  } catch (e) {
    if (!(e instanceof Rollback)) throw e;
  }
}

export async function expectAppError(label: string, code: string, run: () => Promise<unknown>) {
  try {
    await run();
    check(label, false, "no error thrown");
  } catch (e) {
    check(label, e instanceof AppError && e.code === code, e instanceof AppError ? e.code : String(e));
  }
}

/**
 * The app rate-limits sign-ins per address (correctly), and a test that signs in
 * many times would trip it. Only the sign-in counter is cleared, directly in the
 * database, so the application's limit itself stays untouched.
 */
async function clearSignInRateLimit() {
  await pool.query(`delete from rate_limits where key like '%|/sign-in/username'`);
}

export async function loginCookie(username: string, pw: string): Promise<string | null> {
  await clearSignInRateLimit();
  const res = await fetch(`${base}/api/auth/sign-in/username`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: base },
    body: JSON.stringify({ username, password: pw }),
  });
  if (res.status !== 200) return null;
  return res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
}

export async function page(path: string, cookie: string | null) {
  const res = await fetch(base + path, { headers: cookie ? { cookie } : {}, redirect: "manual" });
  return { status: res.status, location: res.headers.get("location") ?? "", body: res.status === 200 ? await res.text() : "" };
}

export async function permsOf(userId: string) {
  const [u] = await db
    .select({ id: users.id, roleId: users.roleId, role: roles.key })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(eq(users.id, userId));
  return loadEffectivePermissions(u.id, u.roleId, u.role);
}

export async function firstActiveAdmin(): Promise<string> {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(and(eq(roles.key, "admin"), eq(users.status, "active")))
    .limit(1);
  if (!row) throw new Error("No active admin to act as. Run db:create-admin first.");
  return row.id;
}
