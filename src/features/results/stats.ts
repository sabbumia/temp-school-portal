import type {
  DistributionRow,
  ResultBand,
  ResultSet,
  StudentResult,
  SubjectStat,
  Summary,
} from "./types";

/**
 * Pure helpers for the results pages: ranking, summaries and per-subject
 * statistics. No database access, so they can be unit-tested.
 */

/** Dense ranking by percentage (ties share a position), same rule as the stored class position. */
export function rankDense(items: { id: string; percentage: number }[]): Map<string, number> {
  const sorted = [...items].sort((a, b) => b.percentage - a.percentage);
  const out = new Map<string, number>();
  let pos = 0;
  let prev: number | null = null;
  for (const r of sorted) {
    if (prev === null || r.percentage !== prev) pos++;
    out.set(r.id, pos);
    prev = r.percentage;
  }
  return out;
}

type Summarisable = Pick<StudentResult, "fullName" | "percentage" | "gpa" | "resultStatus">;

export function summarise(students: Summarisable[]): Summary {
  const total = students.length;
  if (total === 0) {
    return { total: 0, passed: 0, failed: 0, incomplete: 0, passRate: null, avgPercent: null, highestPercent: null, lowestPercent: null, avgGpa: null, topperName: null };
  }
  const passed = students.filter((s) => s.resultStatus === "pass").length;
  const failed = students.filter((s) => s.resultStatus === "fail").length;
  const incomplete = students.filter((s) => s.resultStatus !== "pass" && s.resultStatus !== "fail").length;
  const percents = students.map((s) => s.percentage);
  const gpas = students.map((s) => s.gpa).filter((g): g is number => g !== null);
  const highest = Math.max(...percents);
  const topper = students.find((s) => s.percentage === highest) ?? null;
  return {
    total,
    passed,
    failed,
    incomplete,
    passRate: (passed / total) * 100,
    avgPercent: percents.reduce((a, b) => a + b, 0) / total,
    highestPercent: highest,
    lowestPercent: Math.min(...percents),
    avgGpa: gpas.length ? gpas.reduce((a, b) => a + b, 0) / gpas.length : null,
    topperName: topper?.fullName ?? null,
  };
}

/** Highest / lowest / average and pass counts for each subject over the given students. */
export function subjectStats(subjectIds: string[], students: StudentResult[]): Record<string, SubjectStat> {
  const out: Record<string, SubjectStat> = {};
  for (const id of subjectIds) {
    const scored: { marks: number; name: string }[] = [];
    let absent = 0;
    let exempt = 0;
    let passed = 0;
    let failed = 0;
    for (const s of students) {
      const c = s.cells[id];
      if (!c) continue;
      if (c.markStatus === "scored" && c.marks !== null) {
        scored.push({ marks: c.marks, name: s.fullName });
        if (c.isPass === true) passed++;
        else if (c.isPass === false) failed++;
      } else if (c.markStatus === "absent") absent++;
      else if (c.markStatus === "exempt") exempt++;
    }
    const values = scored.map((x) => x.marks);
    const highest = values.length ? Math.max(...values) : null;
    out[id] = {
      appeared: scored.length,
      absent,
      exempt,
      passed,
      failed,
      highest,
      highestNames: highest === null ? [] : scored.filter((x) => x.marks === highest).map((x) => x.name),
      lowest: values.length ? Math.min(...values) : null,
      average: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null,
      passRate: scored.length ? (passed / scored.length) * 100 : null,
    };
  }
  return out;
}

/** Subject statistics per section, keyed by section id. */
export function statsBySection(set: ResultSet): Record<string, Record<string, SubjectStat>> {
  const ids = set.subjects.map((s) => s.id);
  const out: Record<string, Record<string, SubjectStat>> = {};
  for (const section of set.sections) {
    out[section.id] = subjectStats(ids, set.students.filter((s) => s.sectionId === section.id));
  }
  return out;
}

/** Students' names never go to a student's own view: keep only the numbers. */
export function withoutNames(stats: Record<string, SubjectStat>): Record<string, SubjectStat> {
  const out: Record<string, SubjectStat> = {};
  for (const [k, v] of Object.entries(stats)) out[k] = { ...v, highestNames: [] };
  return out;
}

/** Grade bands from best to worst, for legends and distributions. */
export function sortBands(bands: ResultBand[]): ResultBand[] {
  return [...bands].sort((a, b) => b.maxPercent - a.maxPercent);
}

export function gradeDistribution(students: Pick<StudentResult, "gradeLabel">[], bands: ResultBand[]): DistributionRow[] {
  const total = students.length;
  const rows: DistributionRow[] = sortBands(bands).map((b) => {
    const count = students.filter((s) => s.gradeLabel === b.gradeLabel).length;
    return { label: b.gradeLabel, count, share: total ? (count / total) * 100 : 0, isFail: b.isFail };
  });
  const ungraded = students.filter((s) => !s.gradeLabel || !bands.some((b) => b.gradeLabel === s.gradeLabel)).length;
  if (ungraded > 0) rows.push({ label: "N/A", count: ungraded, share: total ? (ungraded / total) * 100 : 0, isFail: false });
  return rows;
}

/** Marks without noise: 85 -> "85", 84.5 -> "84.5", 84.25 -> "84.25". */
export function fmtMarks(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "-";
  return String(Number(n.toFixed(2)));
}

export function fmtPercent(n: number | null | undefined, digits = 2): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "-";
  return `${n.toFixed(digits)}%`;
}

export function fmtGpa(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "-";
  return n.toFixed(2);
}

export function ordinal(n: number | null | undefined): string {
  if (n === null || n === undefined) return "-";
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}
