import "server-only";
import { and, asc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { classes, sections, studentAttendance, studentEnrollments, students, teacherAssignments } from "@/db/schema";
import { getSetting } from "@/lib/settings";

/** Sections a teacher can mark attendance for. */
export async function teacherSections(teacherId: string, sessionId: string) {
  const subjectWise = await getSetting("attendance.subject_wise_enabled");
  const asClassTeacher = await db.select({ id: sections.id }).from(sections).where(and(eq(sections.sessionId, sessionId), eq(sections.classTeacherId, teacherId)));
  const asSubjectTeacher = await db.select({ id: teacherAssignments.sectionId }).from(teacherAssignments).where(and(eq(teacherAssignments.sessionId, sessionId), eq(teacherAssignments.teacherId, teacherId)));

  const ids = subjectWise
    ? [...new Set([...asClassTeacher.map((r) => r.id), ...asSubjectTeacher.map((r) => r.id)])]
    : asClassTeacher.map((r) => r.id);

  if (ids.length === 0) return [];

  return db
    .select({ id: sections.id, name: sections.name, className: classes.name, enrolled: sql<number>`(select count(*)::int from ${studentEnrollments} e where e.section_id = ${sections.id} and e.status = 'active')` })
    .from(sections)
    .innerJoin(classes, eq(classes.id, sections.classId))
    .where(and(eq(sections.sessionId, sessionId), inArray(sections.id, ids)))
    .orderBy(asc(classes.levelOrder), asc(sections.name));
}

export async function sectionStudents(sectionId: string) {
  return db
    .select({ enrollmentId: studentEnrollments.id, studentId: students.id, fullName: students.fullName, studentCode: students.studentCode, rollNo: studentEnrollments.rollNo })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .where(and(eq(studentEnrollments.sectionId, sectionId), eq(studentEnrollments.status, "active")))
    .orderBy(asc(studentEnrollments.rollNo));
}

export async function sectionAttendance(sectionId: string, date: string) {
  return db
    .select({ id: studentAttendance.id, enrollmentId: studentAttendance.enrollmentId, status: studentAttendance.status, remark: studentAttendance.remark })
    .from(studentAttendance)
    .innerJoin(studentEnrollments, eq(studentEnrollments.id, studentAttendance.enrollmentId))
    .where(and(eq(studentEnrollments.sectionId, sectionId), eq(studentAttendance.attendanceDate, date)));
}

export async function isWithinEditWindow(date: string): Promise<boolean> {
  const days = await getSetting("attendance.edit_window_days");
  const target = new Date(date);
  const limit = new Date();
  limit.setDate(limit.getDate() - days);
  return target >= new Date(limit.toISOString().slice(0, 10));
}

export async function studentAttendanceSummary(enrollmentId: string, month?: { start: string; end: string }) {
  return db
    .select({ status: studentAttendance.status, n: sql<number>`count(*)::int` })
    .from(studentAttendance)
    .where(and(eq(studentAttendance.enrollmentId, enrollmentId), month ? and(gte(studentAttendance.attendanceDate, month.start), lte(studentAttendance.attendanceDate, month.end)) : undefined))
    .groupBy(studentAttendance.status);
}

export async function dailyAttendanceSummary(sessionId: string, date: string) {
  return db
    .select({
      sectionId: sections.id, className: classes.name, sectionName: sections.name,
      total: sql<number>`count(distinct ${studentEnrollments.id})::int`,
      present: sql<number>`count(distinct case when ${studentAttendance.status} in ('present','late') then ${studentEnrollments.id} end)::int`,
      absent: sql<number>`count(distinct case when ${studentAttendance.status} = 'absent' then ${studentEnrollments.id} end)::int`,
      leave: sql<number>`count(distinct case when ${studentAttendance.status} = 'leave' then ${studentEnrollments.id} end)::int`,
      unmarked: sql<number>`count(distinct ${studentEnrollments.id})::int - count(distinct ${studentAttendance.enrollmentId})::int`,
    })
    .from(sections)
    .innerJoin(classes, eq(classes.id, sections.classId))
    .innerJoin(studentEnrollments, and(eq(studentEnrollments.sectionId, sections.id), eq(studentEnrollments.status, "active")))
    .leftJoin(studentAttendance, and(eq(studentAttendance.enrollmentId, studentEnrollments.id), eq(studentAttendance.attendanceDate, date)))
    .where(eq(sections.sessionId, sessionId))
    .groupBy(sections.id, classes.id)
    .orderBy(asc(classes.levelOrder), asc(sections.name));
}
