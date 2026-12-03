import { describe, expect, it } from "vitest";
import { calculateSubjectResults, calculateOverallResult, gradeForPercent, type GradeBand, type SubjectMark } from "@/features/exams/grading";

const bands: GradeBand[] = [
  { gradeLabel: "A+", minPercent: "80", maxPercent: "100", gradePoint: "5.00", isFail: false },
  { gradeLabel: "A", minPercent: "70", maxPercent: "79.99", gradePoint: "4.00", isFail: false },
  { gradeLabel: "B", minPercent: "50", maxPercent: "69.99", gradePoint: "3.00", isFail: false },
  { gradeLabel: "C", minPercent: "40", maxPercent: "49.99", gradePoint: "2.00", isFail: false },
  { gradeLabel: "D", minPercent: "33", maxPercent: "39.99", gradePoint: "1.00", isFail: false },
  { gradeLabel: "F", minPercent: "0", maxPercent: "32.99", gradePoint: "0.00", isFail: true },
];

const mk = (obtained: string, full = "100", pass = "33"): SubjectMark => ({
  marksObtained: obtained, fullMarks: full, passMarks: pass, isOptional: false, countsInTotal: true, markStatus: "scored",
});

describe("grading", () => {
  it("finds the correct grade band for a percentage", () => {
    expect(gradeForPercent(85, bands)?.gradeLabel).toBe("A+");
    expect(gradeForPercent(72, bands)?.gradeLabel).toBe("A");
    expect(gradeForPercent(55, bands)?.gradeLabel).toBe("B");
    expect(gradeForPercent(25, bands)?.gradeLabel).toBe("F");
  });

  it("calculates subject results", () => {
    const results = calculateSubjectResults([mk("85"), mk("45"), mk("30")], bands);
    expect(results[0].gradeLabel).toBe("A+");
    expect(results[0].isPass).toBe(true);
    expect(results[1].gradeLabel).toBe("C");
    expect(results[2].gradeLabel).toBe("F");
    expect(results[2].isPass).toBe(false);
  });

  it("handles absent and exempt students", () => {
    const results = calculateSubjectResults([
      { ...mk("0"), markStatus: "absent" },
      { ...mk("0"), markStatus: "exempt" },
    ], bands);
    expect(results[0].percentage).toBeNull();
    expect(results[0].isPass).toBeNull();
    expect(results[1].isPass).toBe(true);
  });

  it("calculates overall result with GPA", () => {
    const marks = [mk("85"), mk("72"), mk("55"), mk("45")];
    const subResults = calculateSubjectResults(marks, bands);
    const overall = calculateOverallResult(subResults, marks, bands);
    expect(overall.percentage).toBeCloseTo(64.25, 1);
    expect(overall.gpa).toBeCloseTo(3.5, 1);
    expect(overall.resultStatus).toBe("pass");
  });

  it("fails when a subject is failed", () => {
    const marks = [mk("85"), mk("30")];
    const subResults = calculateSubjectResults(marks, bands);
    const overall = calculateOverallResult(subResults, marks, bands);
    expect(overall.resultStatus).toBe("fail");
    expect(overall.failedSubjectCount).toBe(1);
  });

  it("returns incomplete when marks are pending", () => {
    const marks = [mk("85"), { ...mk("0"), markStatus: "pending" }];
    const subResults = calculateSubjectResults(marks, bands);
    const overall = calculateOverallResult(subResults, marks, bands);
    expect(overall.resultStatus).toBe("incomplete");
  });
});
