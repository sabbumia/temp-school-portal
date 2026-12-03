import "server-only";
import { and, count, desc, eq, gte, isNull, lt, ne, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  academicEvents,
  activityLogs,
  classes,
  leaveRequests,
  marks,
  payments,
  sections,
  studentAttendance,
  studentEnrollments,
  studentFees,
  students,
  teachers,
  users,
} from "@/db/schema";
import { monthRange } from "@/lib/dates";
import { getCurrentSession } from "@/lib/school";

/** Admin dashboard (blueprint 4.3): counts, attendance, collection, dues, admissions, approvals, events, activity. */

export async function getAdminDashboard(today: string) {
  const session = await getCurrentSession();
  const month = monthRange(today);

  const [
    studentCount,
    teacherCount,
    classCount,
    attendanceRows,
    collectedRow,
    dueRow,
    recentAdmissions,
    pendingLeave,
    pendingMarks,
    upcomingEvents,
    recentActivity,
    userCount,
  ] = await Promise.all([
    db
      .select({ n: count() })
      .from(students)
      .where(and(eq(students.status, "active"), isNull(students.deletedAt))),
    db
      .select({ n: count() })
      .from(teachers)
      .where(and(eq(teachers.employmentStatus, "active"), isNull(teachers.deletedAt))),
    session
      ? db
          .select({ n: sql<number>`count(distinct ${sections.classId})::int` })
          .from(sections)
          .where(eq(sections.sessionId, session.id))
      : Promise.resolve([{ n: 0 }]),
    db
      .select({ status: studentAttendance.status, n: count() })
      .from(studentAttendance)
      .where(eq(studentAttendance.attendanceDate, today))
      .groupBy(studentAttendance.status),
    db
      .select({ total: sql<string>`coalesce(sum(${payments.amount}), 0)::text` })
      .from(payments)
      .where(
        and(
          eq(payments.status, "completed"),
          gte(payments.paymentDate, month.start),
          lt(payments.paymentDate, month.end),
        ),
      ),
    db
      .select({
        total: sql<string>`coalesce(sum(${studentFees.netAmount} - ${studentFees.paidAmount}), 0)::text`,
        items: count(),
      })
      .from(studentFees)
      .where(sql`${studentFees.status} in ('unpaid', 'partial')`),
    db
      .select({
        id: students.id,
        name: students.fullName,
        code: students.studentCode,
        admissionDate: students.admissionDate,
      })
      .from(students)
      .where(isNull(students.deletedAt))
      .orderBy(desc(students.createdAt))
      .limit(5),
    db.select({ n: count() }).from(leaveRequests).where(eq(leaveRequests.status, "pending")),
    db.select({ n: count() }).from(marks).where(eq(marks.approvalStatus, "pending")),
    session
      ? db
          .select({
            id: academicEvents.id,
            title: academicEvents.title,
            eventType: academicEvents.eventType,
            startDate: academicEvents.startDate,
            endDate: academicEvents.endDate,
          })
          .from(academicEvents)
          .where(and(eq(academicEvents.sessionId, session.id), gte(academicEvents.endDate, today)))
          .orderBy(academicEvents.startDate)
          .limit(5)
      : Promise.resolve([]),
    db
      .select({
        id: activityLogs.id,
        occurredAt: activityLogs.occurredAt,
        actor: activityLogs.actorUsername,
        action: activityLogs.action,
        summary: activityLogs.summary,
      })
      .from(activityLogs)
      .where(ne(activityLogs.action, "auth.login_failed"))
      .orderBy(desc(activityLogs.id))
      .limit(8),
    db
      .select({ n: count() })
      .from(users)
      .where(and(eq(users.status, "active"), isNull(users.deletedAt))),
  ]);

  const att = { present: 0, absent: 0, late: 0, leave: 0 };
  for (const r of attendanceRows) {
    if (r.status in att) att[r.status as keyof typeof att] = r.n;
  }
  const marked = att.present + att.absent + att.late + att.leave;

  return {
    session,
    students: studentCount[0].n,
    teachers: teacherCount[0].n,
    classes: classCount[0].n,
    activeUsers: userCount[0].n,
    attendance: { ...att, marked },
    collectedThisMonth: collectedRow[0].total,
    dues: { total: dueRow[0].total, items: dueRow[0].items },
    recentAdmissions,
    pendingApprovals: { leave: pendingLeave[0].n, marks: pendingMarks[0].n },
    upcomingEvents,
    recentActivity,
  };
}

/** Enrolled students in the current session, used for "attendance not yet marked". */
export async function countEnrolledToday(sessionId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(studentEnrollments)
    .innerJoin(classes, eq(classes.id, studentEnrollments.classId))
    .where(and(eq(studentEnrollments.sessionId, sessionId), eq(studentEnrollments.status, "active")));
  return row.n;
}
