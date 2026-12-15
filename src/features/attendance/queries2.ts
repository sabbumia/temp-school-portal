import "server-only";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { academicEvents, academicSessions, attendanceCorrections, leaveRequests, studentAttendance, studentEnrollments, students, teacherAttendance, teachers, users } from "@/db/schema";

/* ------------------------------------------------------------------ */
/* Teacher Attendance                                                 */
/* ------------------------------------------------------------------ */

export async function teacherAttendanceForDate(date: string) {
  return db
    .select({ id: teacherAttendance.id, teacherId: teacherAttendance.teacherId, teacherName: teachers.fullName, status: teacherAttendance.status, checkInTime: teacherAttendance.checkInTime, checkOutTime: teacherAttendance.checkOutTime, remark: teacherAttendance.remark })
    .from(teacherAttendance)
    .innerJoin(teachers, eq(teachers.id, teacherAttendance.teacherId))
    .where(and(eq(teacherAttendance.attendanceDate, date), isNull(teachers.deletedAt)))
    .orderBy(asc(teachers.fullName));
}

export async function activeTeachers() {
  return db.select({ id: teachers.id, fullName: teachers.fullName, employeeId: teachers.employeeId }).from(teachers).where(and(eq(teachers.employmentStatus, "active"), isNull(teachers.deletedAt))).orderBy(asc(teachers.fullName));
}

/* ------------------------------------------------------------------ */
/* Leave Requests                                                     */
/* ------------------------------------------------------------------ */

export async function listLeaveRequests(status?: string) {
  return db
    .select({ id: leaveRequests.id, teacherId: leaveRequests.teacherId, teacherName: teachers.fullName, leaveType: leaveRequests.leaveType, fromDate: leaveRequests.fromDate, toDate: leaveRequests.toDate, reason: leaveRequests.reason, status: leaveRequests.status, decidedByName: users.name, decidedAt: leaveRequests.decidedAt, decisionNote: leaveRequests.decisionNote })
    .from(leaveRequests)
    .innerJoin(teachers, eq(teachers.id, leaveRequests.teacherId))
    .leftJoin(users, eq(users.id, leaveRequests.decidedBy))
    .where(status ? eq(leaveRequests.status, status) : undefined)
    .orderBy(desc(leaveRequests.createdAt));
}

export async function teacherLeaveRequests(teacherId: string) {
  return db.select().from(leaveRequests).where(eq(leaveRequests.teacherId, teacherId)).orderBy(desc(leaveRequests.createdAt));
}

/* ------------------------------------------------------------------ */
/* Academic Events                                                    */
/* ------------------------------------------------------------------ */

export async function listEvents(sessionId?: string) {
  return db
    .select({ id: academicEvents.id, sessionId: academicEvents.sessionId, sessionName: academicSessions.name, title: academicEvents.title, eventType: academicEvents.eventType, startDate: academicEvents.startDate, endDate: academicEvents.endDate, description: academicEvents.description, isSchoolClosed: academicEvents.isSchoolClosed })
    .from(academicEvents)
    .innerJoin(academicSessions, eq(academicSessions.id, academicEvents.sessionId))
    .where(sessionId ? eq(academicEvents.sessionId, sessionId) : undefined)
    .orderBy(asc(academicEvents.startDate));
}

/* ------------------------------------------------------------------ */
/* Corrections                                                        */
/* ------------------------------------------------------------------ */

export async function attendanceCorrectionsForDate(date: string) {
  return db
    .select({ id: attendanceCorrections.id, attendanceId: attendanceCorrections.attendanceId, oldStatus: attendanceCorrections.oldStatus, newStatus: attendanceCorrections.newStatus, reason: attendanceCorrections.reason, correctedBy: users.name, createdAt: attendanceCorrections.createdAt, studentName: students.fullName, enrollmentId: studentAttendance.enrollmentId })
    .from(attendanceCorrections)
    .innerJoin(studentAttendance, eq(studentAttendance.id, attendanceCorrections.attendanceId))
    .innerJoin(studentEnrollments, eq(studentEnrollments.id, studentAttendance.enrollmentId))
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .leftJoin(users, eq(users.id, attendanceCorrections.correctedBy))
    .where(eq(studentAttendance.attendanceDate, date))
    .orderBy(desc(attendanceCorrections.createdAt));
}
