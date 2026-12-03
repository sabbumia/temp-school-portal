/**
 * Pure grading and result calculation functions (blueprint Phase 6).
 * No database access: takes grade bands and marks, returns grades and GPAs.
 * Unit-testable so the calculation can be verified against hand-worked samples.
 */

export interface GradeBand {
  gradeLabel: string;
  minPercent: string;
  maxPercent: string;
  gradePoint: string;
  isFail: boolean;
}

export interface SubjectMark {
  marksObtained: string | null;
  fullMarks: string;
  passMarks: string;
  isOptional: boolean;
  countsInTotal: boolean;
  markStatus: string;
}

export interface SubjectResult {
  marksObtained: string | null;
  fullMarks: string;
  percentage: number | null;
  gradeLabel: string | null;
  gradePoint: number | null;
  isPass: boolean | null;
}

export interface ExamResult {
  totalMarks: string;
  totalFullMarks: string;
  percentage: number;
  gpa: number | null;
  gradeLabel: string | null;
  resultStatus: "pass" | "fail" | "incomplete";
  failedSubjectCount: number;
  subjects: SubjectResult[];
}

function toNum(v: string): number {
  return Number(v);
}

/** Find the grade band for a percentage. Returns the first matching band (bands should be ordered). */
export function gradeForPercent(percent: number, bands: GradeBand[]): GradeBand | null {
  for (const b of bands) {
    if (percent >= toNum(b.minPercent) && percent <= toNum(b.maxPercent)) return b;
  }
  return null;
}

/** Calculate per-subject results from raw marks. */
export function calculateSubjectResults(marks: SubjectMark[], bands: GradeBand[]): SubjectResult[] {
  return marks.map((m) => {
    if (m.markStatus === "absent" || m.markStatus === "pending") {
      return { marksObtained: null, fullMarks: m.fullMarks, percentage: null, gradeLabel: null, gradePoint: null, isPass: null };
    }
    if (m.markStatus === "exempt") {
      return { marksObtained: null, fullMarks: m.fullMarks, percentage: null, gradeLabel: null, gradePoint: null, isPass: true };
    }
    const obtained = toNum(m.marksObtained ?? "0");
    const full = toNum(m.fullMarks);
    const percent = full > 0 ? (obtained / full) * 100 : 0;
    const band = gradeForPercent(percent, bands);
    return {
      marksObtained: m.marksObtained,
      fullMarks: m.fullMarks,
      percentage: Math.round(percent * 100) / 100,
      gradeLabel: band?.gradeLabel ?? null,
      gradePoint: band ? toNum(band.gradePoint) : null,
      isPass: band ? !band.isFail : null,
    };
  });
}

/** Calculate overall result: total, percentage, GPA, pass/fail. */
export function calculateOverallResult(subjects: SubjectResult[], marks: SubjectMark[], bands: GradeBand[], overallPassPercent?: number): ExamResult {
  let totalMarks = 0;
  let totalFullMarks = 0;
  let totalGradePoints = 0;
  let countedSubjects = 0;
  let failedCount = 0;
  let hasIncomplete = false;

  for (let i = 0; i < subjects.length; i++) {
    const s = subjects[i];
    const m = marks[i];
    if (!m || !m.countsInTotal) continue;
    if (s.percentage === null) { hasIncomplete = true; continue; }
    totalMarks += toNum(s.marksObtained ?? "0");
    totalFullMarks += toNum(s.fullMarks);
    if (s.gradePoint !== null) { totalGradePoints += s.gradePoint; countedSubjects++; }
    if (s.isPass === false) failedCount++;
  }

  const percentage = totalFullMarks > 0 ? Math.round((totalMarks / totalFullMarks) * 10000) / 100 : 0;
  const gpa = countedSubjects > 0 ? Math.round((totalGradePoints / countedSubjects) * 100) / 100 : null;

  const passThreshold = overallPassPercent ?? 33;
  let resultStatus: ExamResult["resultStatus"];
  if (hasIncomplete) resultStatus = "incomplete";
  else if (failedCount > 0 || percentage < passThreshold) resultStatus = "fail";
  else resultStatus = "pass";

  const overallBand = gradeForPercent(percentage, bands);

  return {
    totalMarks: totalMarks.toFixed(2),
    totalFullMarks: totalFullMarks.toFixed(2),
    percentage,
    gpa,
    gradeLabel: overallBand?.gradeLabel ?? null,
    resultStatus,
    failedSubjectCount: failedCount,
    subjects,
  };
}

/** Assign class and section positions based on percentage (ties get the same position). */
export function assignPositions(results: { id: string; percentage: number }[]): Map<string, { classPos: number; sectionPos: number }> {
  const sorted = [...results].sort((a, b) => b.percentage - a.percentage);
  const positions = new Map<string, { classPos: number; sectionPos: number }>();
  let pos = 0;
  let prevPct = -1;
  for (const r of sorted) {
    if (r.percentage !== prevPct) pos++;
    positions.set(r.id, { classPos: pos, sectionPos: pos });
    prevPct = r.percentage;
  }
  return positions;
}
