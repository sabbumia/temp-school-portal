import "server-only";
import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  classes,
  examClasses,
  examSubjects,
  examinations,
  leaveRequests,
  marks,
  sections,
  studentAttendance,
  studentEnrollments,
  subjects,
  teacherAssignments,
  teachers,
  timetableEntries,
  timetablePeriods,
} from "@/db/schema";
import { isoWeekday } from "@/lib/dates";
import { getCurrentSession } from "@/lib/school";
import { getSetting } from "@/lib/settings";
import { noticesForTeacher } from "@/features/notices/visibility";

/**
 * Teacher dashboard (blueprint 4.3): today's classes and periods, attendance
 * not yet marked, exams awaiting marks, notices. The teacher is ALWAYS found
 * from the session user; no id from the request is ever used.
 */

export async function getTeacherByUserId(userId: string) {
  const [row] = await db
    .select({
      id: teachers.id,
      fullName: teachers.fullName,
      employeeId: teachers.employeeId,
      designation: teachers.designation,
      phone: teachers.phone,
      email: teachers.email,
      employmentStatus: teachers.employmentStatus,
    })
    .from(teachers)
    .where(and(eq(teachers.userId, userId), isNull(teachers.deletedAt)))
    .limit(1);
  return row ?? null;
}

/** Periods this teacher teaches on the given ISO weekday, in bell order. */
function todaysPeriods(sessionId: string, teacherId: string, day: number) {
  return db
    .select({
      id: timetableEntries.id,
      periodName: timetablePeriods.name,
      startTime: timetablePeriods.startTime,
      endTime: timetablePeriods.endTime,
      className: classes.name,
      sectionName: sections.name,
      subjectName: subjects.name,
      room: timetableEntries.room,
    })
    .from(timetableEntries)
    .innerJoin(timetablePeriods, eq(timetablePeriods.id, timetableEntries.periodId))
    .innerJoin(sections, eq(sections.id, timetableEntries.sectionId))
    .innerJoin(classes, eq(classes.id, sections.classId))
    .innerJoin(subjects, eq(subjects.id, timetableEntries.subjectId))
    .where(
      and(
        eq(timetableEntries.sessionId, sessionId),
        eq(timetableEntries.teacherId, teacherId),
        eq(timetableEntries.dayOfWeek, day),
      ),
    )
    .orderBy(asc(timetablePeriods.sortOrder));
}

/**
 * Sections whose attendance this teacher may mark, with today's progress.
 * Class teacher always; any assigned teacher only if subject-wise is enabled.
 */
function markableSections(sessionId: string, teacherId: string, today: string, subjectWise: boolean) {
  const asClassTeacher = db
    .select({ id: sections.id })
    .from(sections)
    .where(and(eq(sections.sessionId, sessionId), eq(sections.classTeacherId, teacherId)));
  const asSubjectTeacher = db
    .select({ id: teacherAssignments.sectionId })
    .from(teacherAssignments)
    .where(and(eq(teacherAssignments.sessionId, sessionId), eq(teacherAssignments.teacherId, teacherId)));

  return db
    .select({
      id: sections.id,
      sectionName: sections.name,
      className: classes.name,
      enrolled: sql<number>`(select count(*)::int from ${studentEnrollments} e where e.section_id = ${sections.id} and e.status = 'active')`,
      markedToday: sql<number>`(select count(*)::int from ${studentAttendance} a join ${studentEnrollments} e on e.id = a.enrollment_id where e.section_id = ${sections.id} and a.attendance_date = ${today})`,
    })
    .from(sections)
    .innerJoin(classes, eq(classes.id, sections.classId))
    .where(
      and(
        eq(sections.sessionId, sessionId),
        subjectWise
          ? or(inArray(sections.id, asClassTeacher), inArray(sections.id, asSubjectTeacher))
          : inArray(sections.id, asClassTeacher),
      ),
    )
    .orderBy(asc(classes.levelOrder), asc(sections.name));
}

/** Exams in marks-entry status for the subjects this teacher is assigned to. */
function examsAwaitingMarks(sessionId: string, teacherId: string) {
  return db
    .select({
      examClassId: examClasses.id,
      examName: examinations.name,
      className: classes.name,
      sectionName: sections.name,
      subjectId: subjects.id,
      subjectName: subjects.name,
      pending: sql<number>`(select count(*)::int from ${marks} m join ${studentEnrollments} e on e.id = m.enrollment_id where m.exam_subject_id = ${examSubjects.id} and e.section_id = ${sections.id} and e.status = 'active' and m.mark_status = 'pending')`,
    })
    .from(teacherAssignments)
    .innerJoin(sections, eq(sections.id, teacherAssignments.sectionId))
    .innerJoin(classes, eq(classes.id, sections.classId))
    .innerJoin(
      examClasses,
      and(eq(examClasses.classId, sections.classId), eq(examClasses.status, "marks_entry")),
    )
    .innerJoin(
      examinations,
      and(eq(examinations.id, examClasses.examinationId), eq(examinations.sessionId, sessionId)),
    )
    .innerJoin(
      examSubjects,
      and(
        eq(examSubjects.examClassId, examClasses.id),
        eq(examSubjects.subjectId, teacherAssignments.subjectId),
      ),
    )
    .innerJoin(subjects, eq(subjects.id, teacherAssignments.subjectId))
    .where(and(eq(teacherAssignments.teacherId, teacherId), eq(teacherAssignments.sessionId, sessionId)))
    .orderBy(desc(examinations.startDate));
}

export async function getTeacherDashboard(userId: string, today: string) {
  const teacher = await getTeacherByUserId(userId);
  const session = await getCurrentSession();
  const empty = { periods: [], unmarked: [], exams: [], notices: [], pendingLeave: 0, sectionCount: 0 };
  if (!teacher || !session) return { teacher, session, ...empty };

  const subjectWise = await getSetting("attendance.subject_wise_enabled");

  const [periods, markable, exams, notices, leave, assigned] = await Promise.all([
    todaysPeriods(session.id, teacher.id, isoWeekday(today)),
    markableSections(session.id, teacher.id, today, subjectWise),
    examsAwaitingMarks(session.id, teacher.id),
    noticesForTeacher(teacher.id, 5),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(leaveRequests)
      .where(and(eq(leaveRequests.teacherId, teacher.id), eq(leaveRequests.status, "pending"))),
    db
      .select({ n: sql<number>`count(distinct ${teacherAssignments.sectionId})::int` })
      .from(teacherAssignments)
      .where(and(eq(teacherAssignments.teacherId, teacher.id), eq(teacherAssignments.sessionId, session.id))),
  ]);

  return {
    teacher,
    session,
    periods,
    unmarked: markable.filter((s) => s.enrolled > 0 && s.markedToday === 0),
    exams,
    notices,
    pendingLeave: leave[0].n,
    sectionCount: assigned[0].n,
  };
}
