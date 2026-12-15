import "server-only";
import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { academicSessions, classes, feeAdjustments, feeHeads, feeStructures, paymentAllocations, paymentMethods, payments, studentEnrollments, studentFees, students, users } from "@/db/schema";

/* ------------------------------------------------------------------ */
/* Fee Heads                                                          */
/* ------------------------------------------------------------------ */

export async function listFeeHeads() {
  return db.select().from(feeHeads).orderBy(asc(feeHeads.sortOrder));
}

/* ------------------------------------------------------------------ */
/* Fee Structures                                                     */
/* ------------------------------------------------------------------ */

export async function listFeeStructures(sessionId?: string, classId?: string) {
  return db
    .select({ id: feeStructures.id, sessionId: feeStructures.sessionId, sessionName: academicSessions.name, classId: feeStructures.classId, className: classes.name, feeHeadId: feeStructures.feeHeadId, feeHeadName: feeHeads.name, amount: feeStructures.amount, dueDay: feeStructures.dueDay })
    .from(feeStructures)
    .innerJoin(academicSessions, eq(academicSessions.id, feeStructures.sessionId))
    .innerJoin(classes, eq(classes.id, feeStructures.classId))
    .innerJoin(feeHeads, eq(feeHeads.id, feeStructures.feeHeadId))
    .where(and(sessionId ? eq(feeStructures.sessionId, sessionId) : undefined, classId ? eq(feeStructures.classId, classId) : undefined))
    .orderBy(asc(classes.levelOrder), asc(feeHeads.sortOrder));
}

/* ------------------------------------------------------------------ */
/* Student Fees (Due List)                                            */
/* ------------------------------------------------------------------ */

export async function studentDueList(studentId: string) {
  return db
    .select({ id: studentFees.id, enrollmentId: studentFees.enrollmentId, feeHeadName: feeHeads.name, title: studentFees.title, baseAmount: studentFees.baseAmount, discountAmount: studentFees.discountAmount, netAmount: studentFees.netAmount, paidAmount: studentFees.paidAmount, dueDate: studentFees.dueDate, status: studentFees.status, periodMonth: studentFees.periodMonth })
    .from(studentFees)
    .innerJoin(feeHeads, eq(feeHeads.id, studentFees.feeHeadId))
    .innerJoin(studentEnrollments, eq(studentEnrollments.id, studentFees.enrollmentId))
    .where(and(eq(studentEnrollments.studentId, studentId), sql`${studentFees.status} in ('unpaid', 'partial')`))
    .orderBy(asc(studentFees.dueDate));
}

export async function classDueList(sessionId: string, classId?: string) {
  return db
    .select({ id: studentFees.id, studentId: students.id, studentName: students.fullName, studentCode: students.studentCode, feeHeadName: feeHeads.name, title: studentFees.title, netAmount: studentFees.netAmount, paidAmount: studentFees.paidAmount, dueDate: studentFees.dueDate, status: studentFees.status, className: classes.name })
    .from(studentFees)
    .innerJoin(studentEnrollments, eq(studentEnrollments.id, studentFees.enrollmentId))
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .innerJoin(feeHeads, eq(feeHeads.id, studentFees.feeHeadId))
    .innerJoin(classes, eq(classes.id, studentEnrollments.classId))
    .where(and(eq(studentEnrollments.sessionId, sessionId), classId ? eq(studentEnrollments.classId, classId) : undefined, sql`${studentFees.status} in ('unpaid', 'partial')`))
    .orderBy(asc(classes.levelOrder), asc(students.fullName));
}

/* ------------------------------------------------------------------ */
/* Payments                                                           */
/* ------------------------------------------------------------------ */

export async function listPayments(studentId?: string, dateFrom?: string, dateTo?: string) {
  return db
    .select({ id: payments.id, receiptNo: payments.receiptNo, studentId: payments.studentId, studentName: students.fullName, paymentDate: payments.paymentDate, amount: payments.amount, methodName: paymentMethods.name, referenceNo: payments.referenceNo, status: payments.status, receivedByName: users.name, notes: payments.notes })
    .from(payments)
    .innerJoin(students, eq(students.id, payments.studentId))
    .innerJoin(paymentMethods, eq(paymentMethods.id, payments.methodId))
    .leftJoin(users, eq(users.id, payments.receivedBy))
    .where(and(studentId ? eq(payments.studentId, studentId) : undefined, dateFrom ? gte(payments.paymentDate, dateFrom) : undefined, dateTo ? lte(payments.paymentDate, dateTo) : undefined))
    .orderBy(desc(payments.paymentDate));
}

export async function paymentMethodsList() {
  return db.select().from(paymentMethods).where(eq(paymentMethods.isActive, true)).orderBy(asc(paymentMethods.sortOrder));
}

/* ------------------------------------------------------------------ */
/* Search student for payment                                          */
/* ------------------------------------------------------------------ */

export async function searchStudentForPayment(query: string) {
  return db
    .select({ id: students.id, fullName: students.fullName, studentCode: students.studentCode, className: classes.name, sectionName: sql<string>`sec.name` })
    .from(students)
    .innerJoin(studentEnrollments, and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.status, "active")))
    .innerJoin(classes, eq(classes.id, studentEnrollments.classId))
    .innerJoin(sql`sections sec`, eq(sql`sec.id`, studentEnrollments.sectionId))
    .where(sql`${students.fullName} ilike ${"%" + query + "%"} or ${students.studentCode} ilike ${"%" + query + "%"}`)
    .limit(10);
}
