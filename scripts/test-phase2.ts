import "./_load-env";
import { inArray } from "drizzle-orm";
import { db, pool } from "../src/db/client";
import { accounts, noticeTargets, notices, sessions, userPermissions, users } from "../src/db/schema";
import { testAccounts, type Accounts } from "./_p2-accounts";
import { firstActiveAdmin } from "./_p2-helpers";
import { testHttpAccess } from "./_p2-http";
import { testPermissions } from "./_p2-permissions";

/**
 * Live Phase 2 test against the real database and the dev server on :3000.
 * Creates temporary users and notices, proves the rules, then removes them.
 * Run: npm run test:phase2
 */

let made: Accounts | null = null;
let noticeIds: string[] = [];

async function cleanup() {
  if (noticeIds.length) {
    await db.delete(noticeTargets).where(inArray(noticeTargets.noticeId, noticeIds));
    await db.delete(notices).where(inArray(notices.id, noticeIds));
  }
  if (made) {
    const ids = [made.teacher.id, made.student.id, made.admin.id];
    await db.delete(userPermissions).where(inArray(userPermissions.userId, ids));
    await db.delete(sessions).where(inArray(sessions.userId, ids));
    await db.delete(accounts).where(inArray(accounts.userId, ids));
    // Audit rows are append-only and may reference these users; keep them if so.
    await db.delete(users).where(inArray(users.id, ids)).catch(() => {
      console.log("note: test users kept because audit rows reference them");
      return db.update(users).set({ status: "archived" }).where(inArray(users.id, ids));
    });
  }
}

async function main() {
  const adminId = await firstActiveAdmin();
  console.log("\n== accounts ==");
  made = await testAccounts(adminId);
  console.log("\n== permissions and notices ==");
  noticeIds = await testPermissions(made, adminId);
  console.log("\n== access over HTTP ==");
  await testHttpAccess(made);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await cleanup().catch((e) => console.error("cleanup failed", e));
    await pool.end();
    console.log(process.exitCode ? "\nPHASE 2 TEST: FAILED" : "\nPHASE 2 TEST: ALL PASSED");
  });
