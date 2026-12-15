import "server-only";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  academicSessions,
  classes,
  classSubjects,
  sections,
  studentEnrollments,
  subjects,
  teacherAssignments,
  teachers,
} from "@/db/schema";

/* ------------------------------------------------------------------ */
/* Subjects                                                           */
/* ------------------------------------------------------------------ */

export async function listSubjects() {
  return db.select().from(subjects).orderBy(asc(subjects.name));
}

export async function getSubject(id: string) {
  const [row] = await db.select().from(subjects).where(eq(subjects.id, id)).limit(1);
  return row ?? null;
}

export async function subjectOptions() {
  return db.select({ id: subjects.id, name: subjects.name }).from(subjects).where(eq(subjects.isActive, true)).orderBy(asc(subjects.name));
}

/* ------------------------------------------------------------------ */
/* Class Subjects                                                     */
/* ------------------------------------------------------------------ */

export async function listClassSubjects(sessionId?: string, classId?: string) {
  return db
    .select({
      id: classSubjects.id,
      sessionId: classSubjects.sessionId,
      sessionName: academicSessions.name,
      classId: classSubjects.classId,
      className: classes.name,
      subjectId: classSubjects.subjectId,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      isOptional: classSubjects.isOptional,
      fullMarks: classSubjects.fullMarks,
      passMarks: classSubjects.passMarks,
      countsInTotal: classSubjects.countsInTotal,
      sortOrder: classSubjects.sortOrder,
    })
    .from(classSubjects)
    .innerJoin(academicSessions, eq(academicSessions.id, classSubjects.sessionId))
    .innerJoin(classes, eq(classes.id, classSubjects.classId))
    .innerJoin(subjects, eq(subjects.id, classSubjects.subjectId))
    .where(and(sessionId ? eq(classSubjects.sessionId, sessionId) : undefined, classId ? eq(classSubjects.classId, classId) : undefined))
    .orderBy(asc(classes.levelOrder), asc(classSubjects.sortOrder), asc(subjects.name));
}

/* ------------------------------------------------------------------ */
/* Teacher Assignments                                                */
/* ------------------------------------------------------------------ */

export async function listAssignments(sessionId?: string, teacherId?: string, sectionId?: string) {
  return db
    .select({
      id: teacherAssignments.id,
      sessionId: teacherAssignments.sessionId,
      sessionName: academicSessions.name,
      teacherId: teacherAssignments.teacherId,
      teacherName: teachers.fullName,
      sectionId: teacherAssignments.sectionId,
      sectionName: sections.name,
      className: classes.name,
      subjectId: teacherAssignments.subjectId,
      subjectName: subjects.name,
    })
    .from(teacherAssignments)
    .innerJoin(academicSessions, eq(academicSessions.id, teacherAssignments.sessionId))
    .innerJoin(teachers, eq(teachers.id, teacherAssignments.teacherId))
    .innerJoin(sections, eq(sections.id, teacherAssignments.sectionId))
    .innerJoin(classes, eq(classes.id, sections.classId))
    .innerJoin(subjects, eq(subjects.id, teacherAssignments.subjectId))
    .where(
      and(
        sessionId ? eq(teacherAssignments.sessionId, sessionId) : undefined,
        teacherId ? eq(teacherAssignments.teacherId, teacherId) : undefined,
        sectionId ? eq(teacherAssignments.sectionId, sectionId) : undefined,
      ),
    )
    .orderBy(asc(classes.levelOrder), asc(sections.name), asc(subjects.name));
}

/* ------------------------------------------------------------------ */
/* Teacher options (for dropdowns)                                     */
/* ------------------------------------------------------------------ */

export async function teacherOptions() {
  return db
    .select({ id: teachers.id, name: teachers.fullName })
    .from(teachers)
    .where(and(eq(teachers.employmentStatus, "active"), isNull(teachers.deletedAt)))
    .orderBy(asc(teachers.fullName));
}

/* ------------------------------------------------------------------ */
/* Enrollment counts (for rollover)                                    */
/* ------------------------------------------------------------------ */

export async function enrollmentCountsByClass(sessionId: string) {
  return db
    .select({
      classId: classes.id,
      className: classes.name,
      levelOrder: classes.levelOrder,
      promotesToClassId: classes.promotesToClassId,
      total: sql<number>`count(${studentEnrollments.id})::int`,
    })
    .from(classes)
    .leftJoin(studentEnrollments, and(eq(studentEnrollments.classId, classes.id), eq(studentEnrollments.sessionId, sessionId), eq(studentEnrollments.status, "active")))
    .where(eq(classes.isActive, true))
    .groupBy(classes.id)
    .orderBy(asc(classes.levelOrder));
}

export async function studentsForPromotion(sessionId: string, classId: string) {
  return db
    .select({
      enrollmentId: studentEnrollments.id,
      studentId: studentEnrollments.studentId,
      fullName: sql<string>`s.full_name`,
      studentCode: sql<string>`s.student_code`,
      rollNo: studentEnrollments.rollNo,
      sectionName: sections.name,
    })
    .from(studentEnrollments)
    .innerJoin(sql`students s`, eq(sql`s.id`, studentEnrollments.studentId))
    .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .where(and(eq(studentEnrollments.sessionId, sessionId), eq(studentEnrollments.classId, classId), eq(studentEnrollments.status, "active")))
    .orderBy(asc(sections.name), asc(studentEnrollments.rollNo));
}
