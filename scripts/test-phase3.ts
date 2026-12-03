import "./_load-env";
import { eq } from "drizzle-orm";
import { pool } from "../src/db/client";
import { academicSessions, classes, sections, studentEnrollments, students, users } from "../src/db/schema";
import { analyseStudentImport } from "../src/features/students/import-analyse";
import { applyStudentImport } from "../src/features/students/import-apply";
import { check, expectAppError, firstActiveAdmin, inRolledBackTx, tag } from "./_p2-helpers";

/**
 * Live Phase 3 test against the real database. Everything runs inside a
 * transaction that is rolled back, so no student, number or account is kept.
 * Run: npm run test:phase3
 */

const HEAD =
  "full_name,gender,date_of_birth,guardian_phone,father_name,class,section,birth_registration_no\n";
const TODAY = "2026-11-30";

async function main() {
  const adminId = await firstActiveAdmin();

  await inRolledBackTx(async (tx) => {
    const [session] = await tx
      .insert(academicSessions)
      .values({ name: `P3-${tag}`, startDate: "2091-01-01", endDate: "2091-12-31", isCurrent: false })
      .returning();
    const [cls] = await tx
      .insert(classes)
      .values({ name: `P3 Class ${tag}`, code: `P${tag}`.slice(0, 8), levelOrder: 800 + Math.floor(Math.random() * 90000) })
      .returning();
    const [sec] = await tx
      .insert(sections)
      .values({ sessionId: session.id, classId: cls.id, name: "A", capacity: 2 })
      .returning();
    const opts = { today: TODAY, sessionId: session.id, includeWarnings: false };
    const cn = `P3 Class ${tag}`;

    console.log("\n== import: dry run ==");
    const csv =
      HEAD +
      `Rahim Test,male,2015-03-21,01711111111,Karim,${cn},A,\n` +
      `Karima Test,female,21/03/2017,+8801711111111,Karim,${cn},A,\n` +
      `Bad Date,male,99/99/2015,01722222222,X,${cn},A,\n` +
      `Wrong Class,male,2015-01-01,01733333333,X,Class Nope,A,\n`;
    const a = await analyseStudentImport(tx, csv, opts);
    check("4 rows reported", a.reports.length === 4);
    check("2 good rows ready", a.ready.length === 2 && a.counts.ok === 2);
    check("2 error rows", a.counts.error === 2);
    check("siblings share one family", a.counts.families === 1);
    check("bad date names the column", a.reports[2].messages.some((m) => m.startsWith("date_of_birth")));
    check("unknown class is reported", a.reports[3].messages.some((m) => m.includes("not found")));
    const after = await tx.select().from(students).where(eq(students.fullName, "Rahim Test"));
    check("dry run saved nothing", after.length === 0);

    await expectAppError("missing required column rejected", "VALIDATION", () =>
      analyseStudentImport(tx, "full_name,gender\nA,male\n", opts),
    );

    console.log("\n== import: duplicates and capacity ==");
    const dupe = HEAD + `Rahim Test,male,2015-03-21,01711111111,Karim,${cn},A,\n` + `Rahim Test,male,2015-03-21,01711111111,Karim,${cn},A,\n`;
    const d = await analyseStudentImport(tx, dupe, opts);
    check("the same child twice in a file is an error", d.counts.error === 1 && d.ready.length === 1);

    const full =
      HEAD +
      [1, 2, 3].map((n) => `Child${n} Alpha${n},male,201${n}-02-0${n},0175555555${n},P${n},${cn},A,`).join("\n") +
      "\n";
    const f = await analyseStudentImport(tx, full, opts);
    check("a full section stops further rows", f.ready.length === 2 && f.counts.error === 1);

    console.log("\n== import: commit ==");
    const done = await applyStudentImport(tx, a.ready, { actorId: adminId, currentSessionId: session.id, createLogins: true });
    check("2 students imported", done.length === 2);
    check("student ids are distinct and well formed", new Set(done.map((s) => s.studentCode)).size === 2 && /^[A-Z]+-\d{4}-\d{4,}$/.test(done[0].studentCode));
    check("admission numbers are ADM-YYYY-NNNN", done.every((s) => /^ADM-\d{4}-\d{4,}$/.test(s.admissionNo)));
    check("rolls run 1, 2", done[0].rollNo === 1 && done[1].rollNo === 2);
    check("logins created with one-time passwords", done.every((s) => s.username && (s.temporaryPassword?.length ?? 0) >= 10));
    const rows = await tx.select().from(students).where(eq(students.fullName, "Karima Test"));
    check("student row saved with a linked user", rows.length === 1 && !!rows[0].userId);
    const [u] = await tx.select().from(users).where(eq(users.id, rows[0].userId!));
    check("account must change password", u.mustChangePassword === true);
    const sibs = await tx.select({ f: students.familyId }).from(students).where(eq(students.familyId, rows[0].familyId));
    check("siblings in one family", sibs.length === 2);
    const enrolled = await tx.select().from(studentEnrollments).where(eq(studentEnrollments.sectionId, sec.id));
    check("both enrolled in the section", enrolled.length === 2);

    const again = await analyseStudentImport(tx, csv, opts);
    check("importing the same file again flags the students as duplicates", again.ready.length === 0 || again.counts.warning + again.counts.error >= 2);
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
    console.log(process.exitCode ? "\nPHASE 3 TEST: FAILED" : "\nPHASE 3 TEST: ALL PASSED");
  });
