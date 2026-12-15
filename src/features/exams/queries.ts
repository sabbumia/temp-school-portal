import "server-only";
import { and, asc, desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db/client";
import { academicSessions, classes, examClasses, examinations, examSubjects, gradingScales, grades, marks, sections, studentEnrollments, students, subjects, teacherAssignments } from "@/db/schema";
import { getTeacherByUserId } from "@/features/dashboard/teacher-queries";
import { getCurrentSession } from "@/lib/school";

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

/**
 * Exam classes open for marks entry that this user may work on.
 * Admins see all; teachers see exams for classes where they are the class
 * teacher or have a subject assignment (current session only).
 */
export async function listMarksEntryExamClasses(user: { id: string; role: string }) {
  const session = await getCurrentSession();
  if (!session) return [];

  let classFilter;
  if (user.role !== "admin") {
    const teacher = await getTeacherByUserId(user.id);
    if (!teacher) return [];
    const asClassTeacher = db.select({ id: sections.classId }).from(sections)
      .where(and(eq(sections.sessionId, session.id), eq(sections.classTeacherId, teacher.id)));
    const asSubjectTeacher = db.select({ id: sections.classId }).from(teacherAssignments)
      .innerJoin(sections, eq(sections.id, teacherAssignments.sectionId))
      .where(and(eq(teacherAssignments.sessionId, session.id), eq(teacherAssignments.teacherId, teacher.id)));
    classFilter = or(inArray(examClasses.classId, asClassTeacher), inArray(examClasses.classId, asSubjectTeacher));
  }

  return db
    .select({ id: examClasses.id, examName: examinations.name, className: classes.name, status: examClasses.status, startDate: examinations.startDate })
    .from(examClasses)
    .innerJoin(examinations, eq(examinations.id, examClasses.examinationId))
    .innerJoin(classes, eq(classes.id, examClasses.classId))
    .where(and(eq(examinations.sessionId, session.id), eq(examClasses.status, "marks_entry"), classFilter))
    .orderBy(desc(examinations.startDate), asc(classes.levelOrder));
}

/* ------------------------------------------------------------------ */
/* Marks Grid (students in an exam class with their marks)            */
/* ------------------------------------------------------------------ */

/**
 * Marks access rules:
 *  - admin: view and edit everything.
 *  - class teacher of a section: view ALL subjects of that section's students,
 *    edit only the subjects they are assigned to teach in that section.
 *  - subject teacher of a section: view and edit only their assigned subjects
 *    for that section's students.
 */
export interface MarksAccess {
  isAdmin: boolean;
  classTeacherSections: Set<string>;
  /** `${sectionId}|${subjectId}` */
  assignments: Set<string>;
}

export async function getMarksAccess(user: { id: string; role: string }, sessionId: string): Promise<MarksAccess> {
  if (user.role === "admin") return { isAdmin: true, classTeacherSections: new Set(), assignments: new Set() };
  const teacher = await getTeacherByUserId(user.id);
  if (!teacher) return { isAdmin: false, classTeacherSections: new Set(), assignments: new Set() };
  const [ct, asg] = await Promise.all([
    db.select({ id: sections.id }).from(sections).where(and(eq(sections.sessionId, sessionId), eq(sections.classTeacherId, teacher.id))),
    db.select({ sectionId: teacherAssignments.sectionId, subjectId: teacherAssignments.subjectId }).from(teacherAssignments).where(and(eq(teacherAssignments.sessionId, sessionId), eq(teacherAssignments.teacherId, teacher.id))),
  ]);
  return {
    isAdmin: false,
    classTeacherSections: new Set(ct.map((r) => r.id)),
    assignments: new Set(asg.map((r) => `${r.sectionId}|${r.subjectId}`)),
  };
}

export function canViewMarks(a: MarksAccess, sectionId: string, subjectId: string) {
  return a.isAdmin || a.classTeacherSections.has(sectionId) || a.assignments.has(`${sectionId}|${subjectId}`);
}

export function canEditMarks(a: MarksAccess, sectionId: string, subjectId: string) {
  return a.isAdmin || a.assignments.has(`${sectionId}|${subjectId}`);
}

export async function marksGridData(examClassId: string, user: { id: string; role: string }) {
  const ec = await getExamClass(examClassId);
  if (!ec) return { subjects: [], students: [] };
  const exam = await getExam(ec.examinationId);
  if (!exam) return { subjects: [], students: [] };
  const access = await getMarksAccess(user, exam.sessionId);

  const allExamSubjs = await listExamSubjects(examClassId);
  const enrollmentsAll = await db
    .select({ enrollmentId: studentEnrollments.id, studentId: students.id, fullName: students.fullName, studentCode: students.studentCode, rollNo: studentEnrollments.rollNo, sectionId: sections.id, sectionName: sections.name })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .where(and(eq(studentEnrollments.classId, ec.classId), eq(studentEnrollments.status, "active")))
    .orderBy(asc(sections.name), asc(studentEnrollments.rollNo));

  // Keep only subjects/students this user may see; per-cell edit rights below.
  const examSubjs = allExamSubjs.filter((s) => enrollmentsAll.some((e) => canViewMarks(access, e.sectionId, s.subjectId)));
  const enrollments = enrollmentsAll.filter((e) => allExamSubjs.some((s) => canViewMarks(access, e.sectionId, s.subjectId)));

  const allMarks = examSubjs.length
    ? await db
        .select({ id: marks.id, examSubjectId: marks.examSubjectId, enrollmentId: marks.enrollmentId, markStatus: marks.markStatus, marksObtained: marks.marksObtained, isLocked: marks.isLocked })
        .from(marks)
        .where(inArray(marks.examSubjectId, examSubjs.map((s) => s.id)))
    : [];

  const markMap = new Map<string, typeof allMarks[number]>();
  for (const m of allMarks) markMap.set(`${m.examSubjectId}|${m.enrollmentId}`, m);

  return {
    examClass: ec,
    subjects: examSubjs,
    students: enrollments.map((e) => ({
      ...e,
      marks: examSubjs.map((es) => (canViewMarks(access, e.sectionId, es.subjectId) ? markMap.get(`${es.id}|${e.enrollmentId}`) ?? null : null)),
      viewable: examSubjs.map((es) => canViewMarks(access, e.sectionId, es.subjectId)),
      editable: examSubjs.map((es) => canEditMarks(access, e.sectionId, es.subjectId)),
    })),
  };
}
