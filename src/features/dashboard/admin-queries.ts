import "server-only";
import { and, count, desc, eq, gte, isNull, lt, lte, ne, sql } from "drizzle-orm";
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
import { addDays, monthRange } from "@/lib/dates";
import { getCurrentSession } from "@/lib/school";

/** Admin dashboard (blueprint 4.3): counts, attendance, collection, dues, admissions, approvals, events, activity. */

export async function getAdminDashboard(today: string) {
  const session = await getCurrentSession();
  const month = monthRange(today);
  const trendStart = addDays(today, -6);
  const [sy, sm] = month.start.split("-").map(Number);
  const collectionStart = new Date(Date.UTC(sy, sm - 1 - 5, 1)).toISOString().slice(0, 10);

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
    trendRows,
    collectionRows,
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
    db
      .select({ date: studentAttendance.attendanceDate, status: studentAttendance.status, n: count() })
      .from(studentAttendance)
      .where(and(gte(studentAttendance.attendanceDate, trendStart), lte(studentAttendance.attendanceDate, today)))
      .groupBy(studentAttendance.attendanceDate, studentAttendance.status),
    db
      .select({
        month: sql<string>`substr(${payments.paymentDate}::text, 1, 7)`,
        total: sql<string>`coalesce(sum(${payments.amount}), 0)::text`,
      })
      .from(payments)
      .where(and(eq(payments.status, "completed"), gte(payments.paymentDate, collectionStart), lt(payments.paymentDate, month.end)))
      .groupBy(sql`1`)
      .orderBy(sql`1`),
  ]);

  // Last 7 days: share of recorded students who were present or late. Missing days stay null.
  const byDate = new Map<string, { ok: number; total: number }>();
  for (const r of trendRows) {
    const e = byDate.get(r.date) ?? { ok: 0, total: 0 };
    e.total += r.n;
    if (r.status === "present" || r.status === "late") e.ok += r.n;
    byDate.set(r.date, e);
  }
  const attendanceTrend = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    const e = byDate.get(date);
    return { date, rate: e && e.total > 0 ? (e.ok / e.total) * 100 : null };
  });

  // Last 6 months of completed payments, oldest first, zero-filled.
  const byMonth = new Map(collectionRows.map((r) => [r.month, Number(r.total)]));
  const [cy, cm] = month.start.split("-").map(Number);
  const collectionTrend = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(cy, cm - 1 - (5 - i), 1));
    const key = d.toISOString().slice(0, 7);
    return { month: key, total: byMonth.get(key) ?? 0 };
  });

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
    attendanceTrend,
    collectionTrend,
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
