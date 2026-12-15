import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  academicSessions,
  classes,
  examClasses,
  examResults,
  examinations,
  sections,
  studentEnrollments,
} from "@/db/schema";

export { loadResultView } from "./load-view";
export type { ResultView, Viewer } from "./viewer";

/** A student's published results, newest first, for the summary cards. */
export async function listStudentResults(studentId: string) {
  return db
    .select({
      examClassId: examClasses.id,
      resultId: examResults.id,
      examName: examinations.name,
      examType: examinations.examType,
      sessionName: academicSessions.name,
      className: classes.name,
      sectionName: sections.name,
      totalMarks: examResults.totalMarks,
      totalFullMarks: examResults.totalFullMarks,
      percentage: examResults.percentage,
      gpa: examResults.gpa,
      gradeLabel: examResults.gradeLabel,
      resultStatus: examResults.resultStatus,
      positionInClass: examResults.positionInClass,
      classSize: sql<number>`(select count(*)::int from exam_results er2 where er2.exam_class_id = ${examClasses.id})`,
      publishedAt: examClasses.publishedAt,
    })
    .from(examResults)
    .innerJoin(examClasses, eq(examClasses.id, examResults.examClassId))
    .innerJoin(examinations, eq(examinations.id, examClasses.examinationId))
    .innerJoin(academicSessions, eq(academicSessions.id, examinations.sessionId))
    .innerJoin(classes, eq(classes.id, examClasses.classId))
    .innerJoin(studentEnrollments, eq(studentEnrollments.id, examResults.enrollmentId))
    .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .where(and(eq(studentEnrollments.studentId, studentId), eq(examResults.isPublished, true)))
    .orderBy(desc(examClasses.publishedAt), desc(examinations.startDate));
}

/** One row per (exam, section) the teacher is class teacher of, in the given session. */
export async function listTeacherSectionResults(teacherId: string, sessionId: string) {
  return db
    .select({
      examClassId: examClasses.id,
      examName: examinations.name,
      examType: examinations.examType,
      startDate: examinations.startDate,
      status: examClasses.status,
      className: classes.name,
      sectionId: sections.id,
      sectionName: sections.name,
      total: sql<number>`count(${examResults.id})::int`,
      passed: sql<number>`(count(*) filter (where ${examResults.resultStatus} = 'pass'))::int`,
      avgPercent: sql<string | null>`avg(${examResults.percentage})`,
      topPercent: sql<string | null>`max(${examResults.percentage})`,
    })
    .from(sections)
    .innerJoin(studentEnrollments, eq(studentEnrollments.sectionId, sections.id))
    .innerJoin(examResults, eq(examResults.enrollmentId, studentEnrollments.id))
    .innerJoin(examClasses, eq(examClasses.id, examResults.examClassId))
    .innerJoin(examinations, eq(examinations.id, examClasses.examinationId))
    .innerJoin(classes, eq(classes.id, sections.classId))
    .where(and(eq(sections.classTeacherId, teacherId), eq(sections.sessionId, sessionId)))
    .groupBy(examClasses.id, examinations.id, classes.id, sections.id)
    .orderBy(desc(examinations.startDate), asc(sections.name));
}

export interface AdminResultFilter {
  sessionId?: string;
  examId?: string;
  classId?: string;
  status?: string;
}

/** One row per exam class with its calculated totals, for the admin overview. */
export async function listAdminResults(filter: AdminResultFilter) {
  const conditions = [
    filter.sessionId ? eq(examinations.sessionId, filter.sessionId) : undefined,
    filter.examId ? eq(examClasses.examinationId, filter.examId) : undefined,
    filter.classId ? eq(examClasses.classId, filter.classId) : undefined,
    filter.status ? eq(examClasses.status, filter.status) : undefined,
  ].filter((c) => c !== undefined);

  return db
    .select({
      examClassId: examClasses.id,
      examId: examinations.id,
      examName: examinations.name,
      examType: examinations.examType,
      startDate: examinations.startDate,
      sessionName: academicSessions.name,
      classId: classes.id,
      className: classes.name,
      status: examClasses.status,
      total: sql<number>`count(${examResults.id})::int`,
      passed: sql<number>`(count(*) filter (where ${examResults.resultStatus} = 'pass'))::int`,
      failed: sql<number>`(count(*) filter (where ${examResults.resultStatus} = 'fail'))::int`,
      avgPercent: sql<string | null>`avg(${examResults.percentage})`,
      topPercent: sql<string | null>`max(${examResults.percentage})`,
    })
    .from(examClasses)
    .innerJoin(examinations, eq(examinations.id, examClasses.examinationId))
    .innerJoin(academicSessions, eq(academicSessions.id, examinations.sessionId))
    .innerJoin(classes, eq(classes.id, examClasses.classId))
    .leftJoin(examResults, eq(examResults.examClassId, examClasses.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .groupBy(examClasses.id, examinations.id, academicSessions.id, classes.id)
    .orderBy(desc(examinations.startDate), asc(classes.levelOrder));
}
