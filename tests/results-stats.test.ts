import { describe, expect, it } from "vitest";
import { fmtMarks, gradeDistribution, ordinal, rankDense, subjectStats, summarise, withoutNames } from "@/features/results/stats";
import type { ResultBand, StudentResult } from "@/features/results/types";

const bands: ResultBand[] = [
  { gradeLabel: "F", minPercent: 0, maxPercent: 32.99, gradePoint: 0, remark: null, isFail: true },
  { gradeLabel: "A+", minPercent: 80, maxPercent: 100, gradePoint: 5, remark: null, isFail: false },
  { gradeLabel: "B", minPercent: 50, maxPercent: 79.99, gradePoint: 3, remark: null, isFail: false },
];

function student(name: string, percentage: number, marks: number | null, status = "scored"): StudentResult {
  return {
    resultId: name, enrollmentId: name, studentId: name, fullName: name, studentCode: name, photoFileId: null, gender: "male", dateOfBirth: "2015-01-01",
    fatherName: null, motherName: null, rollNo: 1, sectionId: "s1", sectionName: "A", totalMarks: 0, totalFullMarks: 100, percentage, gpa: percentage >= 80 ? 5 : percentage >= 50 ? 3 : 0,
    gradeLabel: percentage >= 80 ? "A+" : percentage >= 50 ? "B" : "F", resultStatus: percentage >= 33 ? "pass" : "fail", failedSubjectCount: 0, classPosition: null, sectionPosition: null, isPublished: true,
    cells: { math: { markStatus: status, marks, fullMarks: 100, gradeLabel: null, gradePoint: null, isPass: marks === null ? null : marks >= 33 } },
    remarks: null, attendance: null,
  };
}

describe("results stats", () => {
  it("ranks by percentage and lets ties share a position", () => {
    const r = rankDense([{ id: "a", percentage: 90 }, { id: "b", percentage: 90 }, { id: "c", percentage: 70 }]);
    expect(r.get("a")).toBe(1);
    expect(r.get("b")).toBe(1);
    expect(r.get("c")).toBe(2);
  });

  it("summarises pass rate, average and topper", () => {
    const s = summarise([student("Ann", 90, 90), student("Bob", 60, 60), student("Cy", 20, 20)]);
    expect(s.total).toBe(3);
    expect(s.passed).toBe(2);
    expect(s.failed).toBe(1);
    expect(s.passRate).toBeCloseTo(66.67, 1);
    expect(s.avgPercent).toBeCloseTo(56.67, 1);
    expect(s.highestPercent).toBe(90);
    expect(s.lowestPercent).toBe(20);
    expect(s.topperName).toBe("Ann");
  });

  it("returns empty-safe values for no students", () => {
    const s = summarise([]);
    expect(s.total).toBe(0);
    expect(s.passRate).toBeNull();
    expect(s.topperName).toBeNull();
  });

  it("computes subject highest, average and pass counts, ignoring absentees", () => {
    const list = [student("Ann", 90, 90), student("Bob", 60, 60), student("Cy", 20, 20), student("Dee", 0, null, "absent")];
    const st = subjectStats(["math"], list).math;
    expect(st.appeared).toBe(3);
    expect(st.absent).toBe(1);
    expect(st.highest).toBe(90);
    expect(st.highestNames).toEqual(["Ann"]);
    expect(st.lowest).toBe(20);
    expect(st.average).toBeCloseTo(56.67, 1);
    expect(st.passed).toBe(2);
    expect(st.failed).toBe(1);
    expect(st.passRate).toBeCloseTo(66.67, 1);
  });

  it("strips student names for the student-facing view", () => {
    const st = subjectStats(["math"], [student("Ann", 90, 90)]);
    expect(withoutNames(st).math.highestNames).toEqual([]);
    expect(withoutNames(st).math.highest).toBe(90);
  });

  it("builds a grade distribution from best grade to worst", () => {
    const d = gradeDistribution([student("a", 90, 90), student("b", 85, 85), student("c", 10, 10)], bands);
    expect(d.map((r) => r.label)).toEqual(["A+", "B", "F"]);
    expect(d.map((r) => r.count)).toEqual([2, 0, 1]);
    expect(d[0].share).toBeCloseTo(66.67, 1);
  });

  it("formats marks and ordinals", () => {
    expect(fmtMarks(85)).toBe("85");
    expect(fmtMarks(84.5)).toBe("84.5");
    expect(fmtMarks(null)).toBe("-");
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd"]);
  });
});
