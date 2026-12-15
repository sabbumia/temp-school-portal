/**
 * Removes exactly the rows and stored files that seed-demo.ts created, using
 * scripts/demo-manifest.json. Runs in one transaction: all or nothing.
 *
 *   npm run db:remove-demo
 *
 * Not undone (by design): audit log rows (append-only) and the ID / receipt
 * numbers that were used, so real records never reuse a demo number.
 */
import "./_load-env";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { and, eq, inArray } from "drizzle-orm";
import { db, pool } from "../src/db/client";
import * as s from "../src/db/schema";
import { getPrivateStorage } from "../src/lib/storage/adapter";

const MANIFEST = join(process.cwd(), "scripts", "demo-manifest.json");

interface Manifest {
  uploadedKeys: string[];
  tables: Record<string, unknown[]>;
}

// Children before parents, so no foreign key is ever left dangling.
const ORDER = [
  ["payment_allocations", s.paymentAllocations],
  ["payments", s.payments],
  ["fee_adjustments", s.feeAdjustments],
  ["student_fees", s.studentFees],
  ["fee_structures", s.feeStructures],
  ["result_corrections", s.resultCorrections],
  ["exam_result_subjects", s.examResultSubjects],
  ["exam_results", s.examResults],
  ["report_card_remarks", s.reportCardRemarks],
  ["mark_revisions", s.markRevisions],
  ["marks", s.marks],
  ["exam_subjects", s.examSubjects],
  ["exam_classes", s.examClasses],
  ["examinations", s.examinations],
  ["grades", s.grades],
  ["grading_scales", s.gradingScales],
  ["attendance_corrections", s.attendanceCorrections],
  ["student_attendance", s.studentAttendance],
  ["teacher_attendance", s.teacherAttendance],
  ["leave_requests", s.leaveRequests],
  ["academic_events", s.academicEvents],
  ["timetable_entries", s.timetableEntries],
  ["teacher_assignments", s.teacherAssignments],
  ["class_subjects", s.classSubjects],
  ["notice_targets", s.noticeTargets],
  ["notices", s.notices],
  ["notification_deliveries", s.notificationDeliveries],
  ["notifications", s.notifications],
  ["documents", s.documents],
  ["expenses", s.expenses],
  ["payment_methods", s.paymentMethods],
  ["teacher_salaries", s.teacherSalaries],
  ["student_history", s.studentHistory],
  ["student_enrollments", s.studentEnrollments],
  ["sections", s.sections],
  ["students", s.students],
  ["families", s.families],
  ["teachers", s.teachers],
  ["uploaded_files", s.uploadedFiles],
  ["accounts", s.accounts],
  ["users", s.users],
  ["subjects", s.subjects],
  ["academic_sessions", s.academicSessions],
] as const;

async function main() {
  if (!existsSync(MANIFEST)) throw new Error("No scripts/demo-manifest.json: there is no demo data to remove.");
  const m = JSON.parse(readFileSync(MANIFEST, "utf8")) as Manifest;
  const ids = (name: string) => (m.tables[name] ?? []) as string[];

  await db.transaction(async (tx) => {
    // Rows with composite keys.
    for (const r of (m.tables.notice_attachments ?? []) as { noticeId: string; fileId: string }[]) {
      await tx.delete(s.noticeAttachments).where(and(eq(s.noticeAttachments.noticeId, r.noticeId), eq(s.noticeAttachments.fileId, r.fileId)));
    }
    for (const r of (m.tables.notice_reads ?? []) as { noticeId: string; userId: string }[]) {
      await tx.delete(s.noticeReads).where(and(eq(s.noticeReads.noticeId, r.noticeId), eq(s.noticeReads.userId, r.userId)));
    }
    for (const r of (m.tables.user_permissions ?? []) as { userId: string; permissionId: string }[]) {
      await tx.delete(s.userPermissions).where(and(eq(s.userPermissions.userId, r.userId), eq(s.userPermissions.permissionId, r.permissionId)));
    }
    // Photos are referenced by students/teachers; detach before deleting files.
    if (ids("students").length) await tx.update(s.students).set({ photoFileId: null }).where(inArray(s.students.id, ids("students")));
    if (ids("teachers").length) await tx.update(s.teachers).set({ photoFileId: null }).where(inArray(s.teachers.id, ids("teachers")));
    // Login sessions of demo users go with them.
    if (ids("users").length) await tx.delete(s.sessions).where(inArray(s.sessions.userId, ids("users")));

    for (const [name, table] of ORDER) {
      const list = ids(name);
      for (let i = 0; i < list.length; i += 500) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await tx.delete(table).where(inArray((table as any).id, list.slice(i, i + 500)));
      }
      if (list.length) console.log(`  removed ${String(list.length).padStart(5)}  ${name}`);
    }
  });

  const { adapter } = getPrivateStorage();
  const results = await Promise.allSettled(m.uploadedKeys.map((k) => adapter.delete(k)));
  console.log(`  removed ${results.filter((r) => r.status === "fulfilled").length} stored files`);
  unlinkSync(MANIFEST);
  console.log("Demo data removed.");
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
