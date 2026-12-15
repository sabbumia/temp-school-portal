import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { reportCardRemarks, studentAttendance } from "@/db/schema";
import { buildFullSet } from "./build-set";
import { statsBySection, subjectStats, withoutNames } from "./stats";
import type { AttendanceRow, RemarkRow, StudentResult } from "./types";
import type { ResultView, Viewer } from "./viewer";

/** Remarks and attendance, fetched only for the rows that will leave the server. */
async function withExtras(examClassId: string, rows: StudentResult[]): Promise<StudentResult[]> {
  const ids = rows.map((s) => s.enrollmentId);
  const [remarkRows, attendanceRows] = await Promise.all([
    db
      .select({ enrollmentId: reportCardRemarks.enrollmentId, classTeacherRemark: reportCardRemarks.classTeacherRemark, adminRemark: reportCardRemarks.adminRemark, conductGrade: reportCardRemarks.conductGrade, daysPresent: reportCardRemarks.daysPresent, daysTotal: reportCardRemarks.daysTotal })
      .from(reportCardRemarks)
      .where(and(eq(reportCardRemarks.examClassId, examClassId), inArray(reportCardRemarks.enrollmentId, ids))),
    db
      .select({ enrollmentId: studentAttendance.enrollmentId, status: studentAttendance.status, n: sql<number>`count(*)::int` })
      .from(studentAttendance)
      .where(inArray(studentAttendance.enrollmentId, ids))
      .groupBy(studentAttendance.enrollmentId, studentAttendance.status),
  ]);

  const remarksBy = new Map(remarkRows.map((r) => [r.enrollmentId, r]));
  const attendanceBy = new Map<string, AttendanceRow>();
  for (const a of attendanceRows) {
    const row = attendanceBy.get(a.enrollmentId) ?? { present: 0, absent: 0, late: 0, leave: 0, counted: 0, percent: null };
    if (a.status === "present" || a.status === "absent" || a.status === "late" || a.status === "leave") row[a.status] = a.n;
    attendanceBy.set(a.enrollmentId, row);
  }
  for (const row of attendanceBy.values()) {
    row.counted = row.present + row.late + row.absent;
    row.percent = row.counted > 0 ? ((row.present + row.late) / row.counted) * 100 : null;
  }

  return rows.map((s) => {
    const rm = remarksBy.get(s.enrollmentId);
    const remarks: RemarkRow | null = rm ? { classTeacherRemark: rm.classTeacherRemark, adminRemark: rm.adminRemark, conductGrade: rm.conductGrade } : null;
    let attendance = attendanceBy.get(s.enrollmentId) ?? null;
    // Days entered by hand on the report card override the computed figures.
    if (rm && rm.daysTotal !== null && rm.daysPresent !== null && rm.daysTotal > 0) {
      attendance = { present: rm.daysPresent, absent: Math.max(rm.daysTotal - rm.daysPresent, 0), late: 0, leave: 0, counted: rm.daysTotal, percent: (rm.daysPresent / rm.daysTotal) * 100 };
    }
    return { ...s, remarks, attendance };
  });
}

/**
 * One loader for every results screen. Statistics are computed over everyone;
 * rows are then narrowed to what the viewer may see:
 *  - student: own row, only when published (and teacher-style names are removed from statistics)
 *  - teacher: only sections where they are class teacher
 *  - admin: everything
 * Returns null when the exam class is missing or the viewer may see nothing.
 */
export async function loadResultView(examClassId: string, viewer: Viewer): Promise<ResultView | null> {
  const full = await buildFullSet(examClassId);
  if (!full) return null;
  if (viewer.role === "student" && full.status !== "published") return null;

  const sectionSizes: Record<string, number> = {};
  for (const s of full.students) sectionSizes[s.sectionId] = (sectionSizes[s.sectionId] ?? 0) + 1;
  const allSectionStats = statsBySection(full);
  const allClassStats = subjectStats(full.subjects.map((s) => s.id), full.students);

  let students = full.students;
  let sections = full.sections;
  let classStats = allClassStats;

  if (viewer.role === "student") {
    students = full.students.filter((s) => s.studentId === viewer.studentId && s.isPublished);
    sections = full.sections.filter((sec) => students.some((s) => s.sectionId === sec.id));
    classStats = withoutNames(allClassStats);
  } else if (viewer.role === "teacher") {
    sections = full.sections.filter((sec) => sec.classTeacherId === viewer.teacherId);
    students = full.students.filter((s) => sections.some((sec) => sec.id === s.sectionId));
    classStats = withoutNames(allClassStats);
  }
  if (students.length === 0) return null;

  const sectionStats = Object.fromEntries(
    sections.map((sec) => [sec.id, viewer.role === "student" ? withoutNames(allSectionStats[sec.id]) : allSectionStats[sec.id]]),
  );

  return {
    set: { ...full, sections, students: await withExtras(examClassId, students) },
    sectionStats,
    classStats,
    sectionSizes,
    classSize: full.students.length,
  };
}
