import "./_load-env";
import { db } from "../src/db/client";
import { noticeTargets, notices } from "../src/db/schema";
import { noticesForStudent } from "../src/features/notices/visibility";
import { clearUserOverride, getRoleDefaults, setRoleDefaults, setUserOverride } from "../src/features/permissions/service";
import { ALWAYS_ON } from "../src/lib/permissions";
import type { Accounts } from "./_p2-accounts";
import { check, expectAppError, inRolledBackTx, permsOf, tag } from "./_p2-helpers";

/** Overrides, guardrails, role defaults and notice visibility. Returns notice ids for cleanup. */
export async function testPermissions(a: Accounts, actingAdminId: string): Promise<string[]> {
  const set = (userId: string, permission: string, effect: "grant" | "deny") =>
    db.transaction((tx) => setUserOverride(tx, { userId, permission, effect, reason: "test reason", grantedBy: actingAdminId }));

  check("teacher has attendance.mark by default", (await permsOf(a.teacher.id)).has("attendance.mark"));
  check("teacher has no fees.collect by default", !(await permsOf(a.teacher.id)).has("fees.collect"));
  check("student has no marks.enter", !(await permsOf(a.student.id)).has("marks.enter"));
  check("admin holds users.manage", (await permsOf(a.admin.id)).has("users.manage"));

  await expectAppError("cannot grant a management permission to a student", "VALIDATION", () => set(a.student.id, "users.manage", "grant"));
  await expectAppError("cannot grant users.manage to a teacher", "VALIDATION", () => set(a.teacher.id, "users.manage", "grant"));
  await expectAppError("unknown permission is rejected", "VALIDATION", () => set(a.teacher.id, "made.up", "grant"));
  await expectAppError("admin permissions cannot be overridden", "INVALID_STATE", () => set(a.admin.id, "audit.view", "deny"));
  await expectAppError("baseline permission cannot be denied", "INVALID_STATE", () => set(a.teacher.id, "dashboard.view", "deny"));

  await set(a.teacher.id, "students.update", "grant");
  check("a grant adds the permission", (await permsOf(a.teacher.id)).has("students.update"));
  await set(a.teacher.id, "attendance.mark", "deny");
  check("a deny removes a role default", !(await permsOf(a.teacher.id)).has("attendance.mark"));
  await set(a.teacher.id, "attendance.mark", "grant");
  check("changing deny to grant takes effect", (await permsOf(a.teacher.id)).has("attendance.mark"));
  await set(a.teacher.id, "attendance.mark", "deny");
  await db.transaction((tx) => clearUserOverride(tx, { userId: a.teacher.id, permission: "attendance.mark" }));
  check("clearing restores the role default", (await permsOf(a.teacher.id)).has("attendance.mark"));
  await expectAppError("clearing a missing override fails", "NOT_FOUND", () =>
    db.transaction((tx) => clearUserOverride(tx, { userId: a.teacher.id, permission: "attendance.mark" })),
  );

  await expectAppError("role defaults reject a forbidden key", "VALIDATION", () =>
    db.transaction((tx) => setRoleDefaults(tx, "student", ["marks.view", "users.manage"])),
  );
  await inRolledBackTx(async (tx) => {
    await setRoleDefaults(tx, "student", ["marks.view"]);
    // Read through the same transaction: the change is not committed and is rolled back below.
    const stored = await getRoleDefaults(tx, "student");
    check("role defaults keep the always-on baseline even when omitted", ALWAYS_ON.every((k) => stored.has(k)));
    check("role defaults drop what was not requested", !stored.has("timetable.view"));
    check("role defaults keep what was requested", stored.has("marks.view"));
  });

  // Notice visibility: published/draft/expired and the right audience.
  const base = { body: "x", noticeType: "general" as const, createdBy: actingAdminId };
  const past = new Date(Date.now() - 1000);
  const insert = async (title: string, extra: Partial<typeof notices.$inferInsert>) => {
    const [n] = await db.insert(notices).values({ title: `P2 ${title} ${tag}`, ...base, ...extra }).returning({ id: notices.id });
    return n.id;
  };
  const visible = await insert("visible", { status: "published", publishAt: past });
  const teachersOnly = await insert("teachers", { status: "published", publishAt: past });
  const draft = await insert("draft", { status: "draft" });
  const expired = await insert("expired", { status: "published", publishAt: new Date(Date.now() - 100000), expiresAt: past });
  await db.insert(noticeTargets).values([
    { noticeId: visible, audience: "student" },
    { noticeId: teachersOnly, audience: "teacher" },
    { noticeId: draft, audience: "student" },
    { noticeId: expired, audience: "student" },
  ]);
  const seen = (await noticesForStudent({ studentId: a.student.id, classId: null, sectionId: null }, 200)).map((n) => n.id);
  check("student sees a published notice addressed to students", seen.includes(visible));
  check("student does not see a teacher-only notice", !seen.includes(teachersOnly));
  check("student does not see a draft", !seen.includes(draft));
  check("student does not see an expired notice", !seen.includes(expired));
  return [visible, teachersOnly, draft, expired];
}
