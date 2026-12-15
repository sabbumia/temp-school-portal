import "server-only";
import { loadBands, loadCellRows, loadHead, loadResultRows, loadSchool, loadSubjects } from "./load-raw";
import { rankDense } from "./stats";
import type { Cell, ResultBand, ResultSection, ResultSet, ResultSubject, StudentResult } from "./types";
import { num, numOrNull } from "./viewer";

/**
 * Reads the whole exam class and shapes it. Positions are computed over every
 * student here, before any narrowing, so a section or class position is never
 * affected by who is looking. Returns null when the exam class does not exist.
 */
export async function buildFullSet(examClassId: string): Promise<ResultSet | null> {
  const head = await loadHead(examClassId);
  if (!head) return null;

  const [school, bandRows, subjectRows, resultRows, cellRows] = await Promise.all([
    loadSchool(),
    loadBands(head.gradingScaleId),
    loadSubjects(examClassId),
    loadResultRows(examClassId),
    loadCellRows(examClassId),
  ]);

  const bands: ResultBand[] = bandRows.map((b) => ({
    gradeLabel: b.gradeLabel,
    minPercent: num(b.minPercent),
    maxPercent: num(b.maxPercent),
    gradePoint: numOrNull(b.gradePoint),
    remark: b.remark,
    isFail: b.isFail,
  }));

  const subjects: ResultSubject[] = subjectRows.map((s) => ({
    id: s.id,
    subjectId: s.subjectId,
    name: s.name,
    code: s.code,
    fullMarks: num(s.fullMarks),
    passMarks: num(s.passMarks),
    isOptional: s.isOptional,
    countsInTotal: s.countsInTotal,
    examDate: s.examDate,
  }));

  const cellsByResult = new Map<string, Record<string, Cell>>();
  for (const c of cellRows) {
    const map = cellsByResult.get(c.resultId) ?? {};
    map[c.examSubjectId] = { markStatus: c.markStatus, marks: numOrNull(c.marksObtained), fullMarks: num(c.fullMarks), gradeLabel: c.gradeLabel, gradePoint: numOrNull(c.gradePoint), isPass: c.isPass };
    cellsByResult.set(c.resultId, map);
  }

  const sectionMap = new Map<string, ResultSection>();
  for (const r of resultRows) {
    if (!sectionMap.has(r.sectionId)) sectionMap.set(r.sectionId, { id: r.sectionId, name: r.sectionName, classTeacherId: r.classTeacherId, classTeacherName: r.classTeacherName });
  }

  const classRank = rankDense(resultRows.map((r) => ({ id: r.resultId, percentage: num(r.percentage) })));
  const sectionRank = new Map<string, number>();
  for (const sectionId of sectionMap.keys()) {
    const inSection = resultRows.filter((r) => r.sectionId === sectionId).map((r) => ({ id: r.resultId, percentage: num(r.percentage) }));
    for (const [id, pos] of rankDense(inSection)) sectionRank.set(id, pos);
  }

  const students: StudentResult[] = resultRows.map((r) => ({
    resultId: r.resultId,
    enrollmentId: r.enrollmentId,
    studentId: r.studentId,
    fullName: r.fullName,
    studentCode: r.studentCode,
    photoFileId: r.photoFileId,
    gender: r.gender,
    dateOfBirth: r.dateOfBirth,
    fatherName: r.fatherName,
    motherName: r.motherName,
    rollNo: r.rollNo,
    sectionId: r.sectionId,
    sectionName: r.sectionName,
    totalMarks: num(r.totalMarks),
    totalFullMarks: num(r.totalFullMarks),
    percentage: num(r.percentage),
    gpa: numOrNull(r.gpa),
    gradeLabel: r.gradeLabel,
    resultStatus: r.resultStatus,
    failedSubjectCount: r.failedSubjectCount,
    classPosition: classRank.get(r.resultId) ?? null,
    sectionPosition: sectionRank.get(r.resultId) ?? null,
    isPublished: r.isPublished,
    cells: cellsByResult.get(r.resultId) ?? {},
    remarks: null,
    attendance: null,
  }));

  return {
    examClassId,
    status: head.status,
    publishedAt: head.publishedAt,
    overallPassPercent: numOrNull(head.overallPassPercent),
    exam: { id: head.examId, name: head.examName, examType: head.examType, startDate: head.startDate, endDate: head.endDate },
    session: { id: head.sessionId, name: head.sessionName },
    classInfo: { id: head.classId, name: head.className },
    scaleName: head.scaleName,
    school,
    bands,
    subjects,
    sections: [...sectionMap.values()],
    students,
  };
}
