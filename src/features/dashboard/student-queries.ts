import "server-only";
import { and, asc, desc, eq, gte, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  classes,
  examClasses,
  examResults,
  examinations,
  sections,
  studentAttendance,
  studentEnrollments,
  studentFees,
  students,
  subjects,
  teachers,
  timetableEntries,
  timetablePeriods,
} from "@/db/schema";
import { isoWeekday, monthRange } from "@/lib/dates";
import { getCurrentSession } from "@/lib/school";
import { getSetting } from "@/lib/settings";
import { noticesForStudent } from "@/features/notices/visibility";

/**
 * Student dashboard (blueprint 4.3). The student is ALWAYS found from the
 * session user. Only a reduced profile is selected: no internal notes, no
 * discount reasons, no other students, no class positions.
 */

export async function getStudentByUserId(userId: string) {
  const [row] = await db
    .select({
      id: students.id,
      studentCode: students.studentCode,
      fullName: students.fullName,
      gender: students.gender,
      dateOfBirth: students.dateOfBirth,
      bloodGroup: students.bloodGroup,
      phone: students.phone,
      admissionDate: students.admissionDate,
      status: students.status,
    })
    .from(students)
    .where(and(eq(students.userId, userId), isNull(students.deletedAt)))
    .limit(1);
  return row ?? null;
}

export async function getStudentEnrollment(studentId: string, sessionId: string) {
  const [row] = await db
    .select({
      id: studentEnrollments.id,
      rollNo: studentEnrollments.rollNo,
      classId: studentEnrollments.classId,
      sectionId: studentEnrollments.sectionId,
      className: classes.name,
      sectionName: sections.name,
    })
    .from(studentEnrollments)
    .innerJoin(classes, eq(classes.id, studentEnrollments.classId))
    .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .where(and(eq(studentEnrollments.studentId, studentId), eq(studentEnrollments.sessionId, sessionId)))
    .limit(1);
  return row ?? null;
}

export interface AttendanceSummary {
  present: number;
  absent: number;
  late: number;
  leave: number;
  total: number;
  /** Late counts as attended; leave is excused and left out of the denominator. */
  percent: number | null;
}

export function summariseAttendance(rows: { status: string; n: number }[]): AttendanceSummary {
  const s: AttendanceSummary = { present: 0, absent: 0, late: 0, leave: 0, total: 0, percent: null };
  for (const r of rows) {
    if (r.status === "present" || r.status === "absent" || r.status === "late" || r.status === "leave") {
      s[r.status] = r.n;
    }
    s.total += r.n;
  }
  const counted = s.present + s.late + s.absent;
  s.percent = counted > 0 ? ((s.present + s.late) / counted) * 100 : null;
  return s;
}

function todaysTimetable(sessionId: string, sectionId: string, day: number) {
  return db
    .select({
      id: timetableEntries.id,
      periodName: timetablePeriods.name,
      startTime: timetablePeriods.startTime,
      endTime: timetablePeriods.endTime,
      subjectName: subjects.name,
      teacherName: teachers.fullName,
      room: timetableEntries.room,
    })
    .from(timetableEntries)
    .innerJoin(timetablePeriods, eq(timetablePeriods.id, timetableEntries.periodId))
    .innerJoin(subjects, eq(subjects.id, timetableEntries.subjectId))
    .innerJoin(teachers, eq(teachers.id, timetableEntries.teacherId))
    .where(
      and(
        eq(timetableEntries.sessionId, sessionId),
        eq(timetableEntries.sectionId, sectionId),
        eq(timetableEntries.dayOfWeek, day),
      ),
    )
    .orderBy(asc(timetablePeriods.sortOrder));
}

function attendanceCounts(enrollmentId: string, range?: { start: string; end: string }) {
  return db
    .select({ status: studentAttendance.status, n: sql<number>`count(*)::int` })
    .from(studentAttendance)
    .where(
      and(
        eq(studentAttendance.enrollmentId, enrollmentId),
        range ? gte(studentAttendance.attendanceDate, range.start) : undefined,
        range ? lt(studentAttendance.attendanceDate, range.end) : undefined,
      ),
    )
    .groupBy(studentAttendance.status);
}

/** Latest PUBLISHED result of the student's own enrollment. Class position is never selected. */
function latestPublishedResult(enrollmentId: string) {
  return db
    .select({
      examClassId: examClasses.id,
      examName: examinations.name,
      percentage: examResults.percentage,
      gpa: examResults.gpa,
      gradeLabel: examResults.gradeLabel,
      resultStatus: examResults.resultStatus,
      publishedAt: examClasses.publishedAt,
    })
    .from(examResults)
    .innerJoin(examClasses, eq(examClasses.id, examResults.examClassId))
    .innerJoin(examinations, eq(examinations.id, examClasses.examinationId))
    .where(
      and(
        eq(examResults.enrollmentId, enrollmentId),
        eq(examResults.isPublished, true),
        eq(examClasses.status, "published"),
      ),
    )
    .orderBy(desc(examClasses.publishedAt))
    .limit(1);
}

function openFees(enrollmentId: string) {
  return db
    .select({
      due: sql<string>`coalesce(sum(${studentFees.netAmount} - ${studentFees.paidAmount}), 0)::text`,
      items: sql<number>`count(*)::int`,
    })
    .from(studentFees)
    .where(and(eq(studentFees.enrollmentId, enrollmentId), sql`${studentFees.status} in ('unpaid', 'partial')`));
}

export async function getStudentDashboard(userId: string, today: string) {
  const student = await getStudentByUserId(userId);
  const session = await getCurrentSession();
  const empty = { enrollment: null, periods: [], attendance: null, latestResult: null, fees: null, notices: [] };
  if (!student || !session) return { student, session, ...empty };

  const enrollment = await getStudentEnrollment(student.id, session.id);
  if (!enrollment) return { student, session, ...empty };

  const showFees = await getSetting("fees.show_to_students");

  const [periods, overall, thisMonth, latest, fees, notices] = await Promise.all([
    todaysTimetable(session.id, enrollment.sectionId, isoWeekday(today)),
    attendanceCounts(enrollment.id),
    attendanceCounts(enrollment.id, monthRange(today)),
    latestPublishedResult(enrollment.id),
    showFees ? openFees(enrollment.id) : Promise.resolve(null),
    noticesForStudent(
      { studentId: student.id, classId: enrollment.classId, sectionId: enrollment.sectionId },
      5,
    ),
  ]);

  return {
    student,
    session,
    enrollment,
    periods,
    attendance: { session: summariseAttendance(overall), month: summariseAttendance(thisMonth) },
    latestResult: latest[0] ?? null,
    fees: fees ? { due: fees[0].due, items: fees[0].items } : null,
    notices,
  };
}

