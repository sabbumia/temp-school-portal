import { fmtGpa, fmtPercent, gradeDistribution, summarise } from "./stats";
import type { ResultBand, StudentResult } from "./types";
import { Bar, Metric } from "./ui-bits";

/** KPI tiles for a group of students (a section, or a whole class). */
export function SheetKpis({ students }: { students: StudentResult[] }) {
  const s = summarise(students);
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
      <Metric label="Students" value={s.total} />
      <Metric label="Passed" value={s.passed} tone="success" />
      <Metric label="Failed" value={s.failed} tone={s.failed > 0 ? "danger" : "default"} hint={s.incomplete > 0 ? `${s.incomplete} incomplete` : undefined} />
      <Metric label="Pass rate" value={fmtPercent(s.passRate, 1)} />
      <Metric label="Avg %" value={fmtPercent(s.avgPercent, 1)} />
      <Metric label="Highest %" value={fmtPercent(s.highestPercent, 1)} hint={s.topperName ?? undefined} />
      <Metric label="Lowest %" value={fmtPercent(s.lowestPercent, 1)} />
      <Metric label="Avg GPA" value={fmtGpa(s.avgGpa)} />
    </div>
  );
}

/** How many students earned each grade. */
export function GradeDistribution({ students, bands }: { students: StudentResult[]; bands: ResultBand[] }) {
  const rows = gradeDistribution(students, bands);
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section className="break-inside-avoid rounded-xl border p-3">
      <h3 className="mb-2 text-sm font-semibold">Grade distribution</h3>
      <ul className="space-y-1.5">
        {rows.map((r) => (
          <li key={r.label} className="grid grid-cols-[2.5rem_1fr_4.5rem] items-center gap-2 text-xs">
            <span className="font-semibold">{r.label}</span>
            <Bar value={r.count} max={max} tone={r.isFail ? "danger" : "primary"} />
            <span className="tabular text-right text-muted-foreground">{r.count} · {r.share.toFixed(0)}%</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Students who failed or came close to failing: who needs support first. */
export function NeedsSupport({ students }: { students: StudentResult[] }) {
  const list = students
    .filter((s) => s.resultStatus !== "pass" || s.failedSubjectCount > 0)
    .sort((a, b) => b.failedSubjectCount - a.failedSubjectCount || a.percentage - b.percentage);
  return (
    <section className="break-inside-avoid rounded-xl border p-3">
      <h3 className="mb-2 text-sm font-semibold">Needs attention <span className="font-normal text-muted-foreground">({list.length})</span></h3>
      {list.length === 0 ? (
        <p className="text-xs text-muted-foreground">Everyone passed every subject.</p>
      ) : (
        <ul className="divide-y text-xs">
          {list.slice(0, 8).map((s) => (
            <li key={s.resultId} className="flex items-center justify-between gap-2 py-1.5">
              <span className="min-w-0 truncate"><span className="tabular mr-1.5 text-muted-foreground">#{s.rollNo ?? "-"}</span>{s.fullName}</span>
              <span className="tabular shrink-0 text-destructive">
                {s.failedSubjectCount > 0 ? `${s.failedSubjectCount} failed · ` : ""}{fmtPercent(s.percentage, 1)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
