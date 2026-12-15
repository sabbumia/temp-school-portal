import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  academicSessions,
  classes,
  examClasses,
  examResults,
  examResultSubjects,
  examSubjects,
  examinations,
  families,
  grades,
  gradingScales,
  schoolProfile,
  sections,
  studentEnrollments,
  students,
  subjects,
  teachers,
} from "@/db/schema";
import { DEFAULT_SCHOOL_NAME } from "@/lib/school";
import type { SchoolInfo } from "./types";

/** Raw reads for one exam class. Nothing here is narrowed by viewer: callers must do that. */

export async function loadSchool(): Promise<SchoolInfo> {
  const [row] = await db
    .select({ name: schoolProfile.name, address: schoolProfile.address, phone: schoolProfile.phone, email: schoolProfile.email, eiin: schoolProfile.eiin, motto: schoolProfile.motto })
    .from(schoolProfile)
    .where(eq(schoolProfile.id, 1));
  return {
    name: row?.name?.trim() || DEFAULT_SCHOOL_NAME,
    address: row?.address ?? null,
    phone: row?.phone ?? null,
    email: row?.email ?? null,
    eiin: row?.eiin ?? null,
    motto: row?.motto ?? null,
  };
}

export async function loadHead(examClassId: string) {
  const [head] = await db
    .select({
      status: examClasses.status,
      publishedAt: examClasses.publishedAt,
      overallPassPercent: examClasses.overallPassPercent,
      gradingScaleId: examClasses.gradingScaleId,
      scaleName: gradingScales.name,
      examId: examinations.id,
      examName: examinations.name,
      examType: examinations.examType,
      startDate: examinations.startDate,
      endDate: examinations.endDate,
      sessionId: academicSessions.id,
      sessionName: academicSessions.name,
      classId: classes.id,
      className: classes.name,
    })
    .from(examClasses)
    .innerJoin(examinations, eq(examinations.id, examClasses.examinationId))
    .innerJoin(academicSessions, eq(academicSessions.id, examinations.sessionId))
    .innerJoin(classes, eq(classes.id, examClasses.classId))
    .innerJoin(gradingScales, eq(gradingScales.id, examClasses.gradingScaleId))
    .where(eq(examClasses.id, examClassId))
    .limit(1);
  return head ?? null;
}

export function loadBands(gradingScaleId: string) {
  return db.select().from(grades).where(eq(grades.gradingScaleId, gradingScaleId)).orderBy(desc(grades.maxPercent));
}

export function loadSubjects(examClassId: string) {
  return db
    .select({ id: examSubjects.id, subjectId: examSubjects.subjectId, name: subjects.name, code: subjects.code, fullMarks: examSubjects.fullMarks, passMarks: examSubjects.passMarks, isOptional: examSubjects.isOptional, countsInTotal: examSubjects.countsInTotal, examDate: examSubjects.examDate })
    .from(examSubjects)
    .innerJoin(subjects, eq(subjects.id, examSubjects.subjectId))
    .where(eq(examSubjects.examClassId, examClassId))
    .orderBy(asc(examSubjects.sortOrder), asc(subjects.name));
}

export function loadResultRows(examClassId: string) {
  return db
    .select({
      resultId: examResults.id,
      enrollmentId: examResults.enrollmentId,
      totalMarks: examResults.totalMarks,
      totalFullMarks: examResults.totalFullMarks,
      percentage: examResults.percentage,
      gpa: examResults.gpa,
      gradeLabel: examResults.gradeLabel,
      resultStatus: examResults.resultStatus,
      failedSubjectCount: examResults.failedSubjectCount,
      isPublished: examResults.isPublished,
      studentId: students.id,
      fullName: students.fullName,
      studentCode: students.studentCode,
      photoFileId: students.photoFileId,
      gender: students.gender,
      dateOfBirth: students.dateOfBirth,
      fatherName: families.fatherName,
      motherName: families.motherName,
      rollNo: studentEnrollments.rollNo,
      sectionId: studentEnrollments.sectionId,
      sectionName: sections.name,
      classTeacherId: sections.classTeacherId,
      classTeacherName: teachers.fullName,
    })
    .from(examResults)
    .innerJoin(studentEnrollments, eq(studentEnrollments.id, examResults.enrollmentId))
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .innerJoin(families, eq(families.id, students.familyId))
    .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .leftJoin(teachers, eq(teachers.id, sections.classTeacherId))
    .where(eq(examResults.examClassId, examClassId))
    .orderBy(asc(sections.name), asc(studentEnrollments.rollNo), asc(students.fullName));
}

export function loadCellRows(examClassId: string) {
  return db
    .select({
      resultId: examResultSubjects.examResultId,
      examSubjectId: examResultSubjects.examSubjectId,
      markStatus: examResultSubjects.markStatus,
      marksObtained: examResultSubjects.marksObtained,
      fullMarks: examResultSubjects.fullMarks,
      gradeLabel: examResultSubjects.gradeLabel,
      gradePoint: examResultSubjects.gradePoint,
      isPass: examResultSubjects.isPass,
    })
    .from(examResultSubjects)
    .innerJoin(examResults, eq(examResults.id, examResultSubjects.examResultId))
    .where(eq(examResults.examClassId, examClassId));
}
