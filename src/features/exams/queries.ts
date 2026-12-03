import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { academicSessions, classes, examClasses, examinations, examSubjects, gradingScales, grades, marks, sections, studentEnrollments, students, subjects } from "@/db/schema";

/* ------------------------------------------------------------------ */
/* Grading Scales                                                     */
/* ------------------------------------------------------------------ */

export async function listGradingScales() {
  return db.select().from(gradingScales).orderBy(asc(gradingScales.name));
}

export async function getGradingScaleWithBands(id: string) {
  const [scale] = await db.select().from(gradingScales).where(eq(gradingScales.id, id)).limit(1);
  if (!scale) return null;
  const bands = await db.select().from(grades).where(eq(grades.gradingScaleId, id)).orderBy(asc(grades.sortOrder));
  return { ...scale, bands };
}

/* ------------------------------------------------------------------ */
/* Examinations                                                       */
/* ------------------------------------------------------------------ */

export async function listExams(sessionId?: string) {
  return db
    .select({ id: examinations.id, sessionId: examinations.sessionId, sessionName: academicSessions.name, name: examinations.name, examType: examinations.examType, startDate: examinations.startDate, endDate: examinations.endDate, resultWeight: examinations.resultWeight, isActive: examinations.isActive })
    .from(examinations)
    .innerJoin(academicSessions, eq(academicSessions.id, examinations.sessionId))
    .where(sessionId ? eq(examinations.sessionId, sessionId) : undefined)
    .orderBy(desc(examinations.startDate));
}

export async function getExam(id: string) {
  const [row] = await db.select().from(examinations).where(eq(examinations.id, id)).limit(1);
  return row ?? null;
}

/* ------------------------------------------------------------------ */
/* Exam Classes                                                       */
/* ------------------------------------------------------------------ */

export async function listExamClasses(examinationId: string) {
  return db
    .select({ id: examClasses.id, examinationId: examClasses.examinationId, classId: examClasses.classId, className: classes.name, gradingScaleId: examClasses.gradingScaleId, gradingScaleName: gradingScales.name, overallPassPercent: examClasses.overallPassPercent, status: examClasses.status, requireApproval: examClasses.requireApproval, publishedAt: examClasses.publishedAt })
    .from(examClasses)
    .innerJoin(classes, eq(classes.id, examClasses.classId))
    .innerJoin(gradingScales, eq(gradingScales.id, examClasses.gradingScaleId))
    .where(eq(examClasses.examinationId, examinationId))
    .orderBy(asc(classes.levelOrder));
}

export async function getExamClass(id: string) {
  const [row] = await db.select().from(examClasses).where(eq(examClasses.id, id)).limit(1);
  return row ?? null;
}

/* ------------------------------------------------------------------ */
/* Exam Subjects                                                      */
/* ------------------------------------------------------------------ */

export async function listExamSubjects(examClassId: string) {
  return db
    .select({ id: examSubjects.id, examClassId: examSubjects.examClassId, subjectId: examSubjects.subjectId, subjectName: subjects.name, fullMarks: examSubjects.fullMarks, passMarks: examSubjects.passMarks, examDate: examSubjects.examDate, isOptional: examSubjects.isOptional, countsInTotal: examSubjects.countsInTotal, sortOrder: examSubjects.sortOrder })
    .from(examSubjects)
    .innerJoin(subjects, eq(subjects.id, examSubjects.subjectId))
    .where(eq(examSubjects.examClassId, examClassId))
    .orderBy(asc(examSubjects.sortOrder));
}

/* ------------------------------------------------------------------ */
/* Marks Grid (students in an exam class with their marks)            */
/* ------------------------------------------------------------------ */

export async function marksGridData(examClassId: string) {
  const ec = await getExamClass(examClassId);
  if (!ec) return { subjects: [], students: [] };

  const examSubjs = await listExamSubjects(examClassId);
  const enrollments = await db
    .select({ enrollmentId: studentEnrollments.id, studentId: students.id, fullName: students.fullName, studentCode: students.studentCode, rollNo: studentEnrollments.rollNo, sectionName: sections.name })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .where(and(eq(studentEnrollments.classId, ec.classId), eq(studentEnrollments.status, "active")))
    .orderBy(asc(sections.name), asc(studentEnrollments.rollNo));

  const allMarks = await db
    .select({ id: marks.id, examSubjectId: marks.examSubjectId, enrollmentId: marks.enrollmentId, markStatus: marks.markStatus, marksObtained: marks.marksObtained, isLocked: marks.isLocked })
    .from(marks)
    .where(and(eq(marks.examSubjectId, sql`any(${examSubjs.map((s) => s.id)})`)));

  const markMap = new Map<string, typeof allMarks[number]>();
  for (const m of allMarks) markMap.set(`${m.examSubjectId}|${m.enrollmentId}`, m);

  return {
    examClass: ec,
    subjects: examSubjs,
    students: enrollments.map((e) => ({
      ...e,
      marks: examSubjs.map((es) => markMap.get(`${es.id}|${e.enrollmentId}`) ?? null),
    })),
  };
}
