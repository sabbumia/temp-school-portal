import { formatDate } from "@/lib/dates";
import { fmtMarks } from "./stats";
import type { ResultBand, ResultSet, StudentResult, SubjectStat } from "./types";
import { Bar, toneForRate } from "./ui-bits";

/** The student's score against the section average, per subject, as percentages of full marks. */
export function PerformanceBars({ set, s, stats }: { set: ResultSet; s: StudentResult; stats: Record<string, SubjectStat> }) {
  const rows = set.subjects.map((sub) => {
    const c = s.cells[sub.id];
    const mine = c?.markStatus === "scored" && c.marks !== null && sub.fullMarks > 0 ? (c.marks / sub.fullMarks) * 100 : null;
    const average = stats[sub.id]?.average;
    const avg = average !== null && average !== undefined && sub.fullMarks > 0 ? (average / sub.fullMarks) * 100 : null;
    return { sub, mine, avg };
  });
  return (
    <section className="break-inside-avoid rounded-xl border p-3">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Performance by subject</h3>
        <span className="text-[11px] text-muted-foreground">Bar: this student · Mark: section average</span>
      </div>
      <ul className="space-y-2">
        {rows.map(({ sub, mine, avg }) => (
          <li key={sub.id} className="grid grid-cols-[7rem_1fr_3rem] items-center gap-2 text-xs sm:grid-cols-[9rem_1fr_3rem]">
            <span className="truncate font-medium">{sub.name}</span>
            <span className="relative block">
              <Bar value={mine} tone={toneForRate(mine)} className="h-2.5" />
              {avg !== null && <span aria-hidden className="absolute -top-0.5 h-3.5 w-0.5 bg-foreground/70" style={{ left: `${Math.min(avg, 100)}%` }} />}
            </span>
            <span className="tabular text-right">{mine === null ? "-" : `${mine.toFixed(0)}%`}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function GradeLegend({ bands }: { bands: ResultBand[] }) {
  return (
    <section className="break-inside-avoid rounded-xl border p-3">
      <h3 className="mb-2 text-sm font-semibold">Grading scale</h3>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {[...bands].sort((a, b) => b.maxPercent - a.maxPercent).map((b) => (
          <span key={b.gradeLabel} className="tabular whitespace-nowrap">
            <strong>{b.gradeLabel}</strong> {fmtMarks(b.minPercent)}–{fmtMarks(b.maxPercent)}%{b.gradePoint !== null ? ` · GP ${b.gradePoint.toFixed(2)}` : ""}
          </span>
        ))}
      </div>
    </section>
  );
}

export function AttendanceAndRemarks({ s }: { s: StudentResult }) {
  const a = s.attendance;
  const r = s.remarks;
  return (
    <section className="grid break-inside-avoid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border p-3">
        <h3 className="mb-2 text-sm font-semibold">Attendance</h3>
        {a && a.counted > 0 ? (
          <dl className="grid grid-cols-4 gap-2 text-center text-xs">
            <div><dt className="text-muted-foreground">Present</dt><dd className="tabular text-base font-semibold">{a.present}</dd></div>
            <div><dt className="text-muted-foreground">Late</dt><dd className="tabular text-base font-semibold">{a.late}</dd></div>
            <div><dt className="text-muted-foreground">Absent</dt><dd className="tabular text-base font-semibold">{a.absent}</dd></div>
            <div><dt className="text-muted-foreground">Rate</dt><dd className="tabular text-base font-semibold">{a.percent === null ? "-" : `${a.percent.toFixed(0)}%`}</dd></div>
          </dl>
        ) : (
          <p className="text-xs text-muted-foreground">No attendance recorded.</p>
        )}
        <p className="mt-2 text-xs text-muted-foreground">Conduct: <strong className="text-foreground">{r?.conductGrade || "-"}</strong></p>
      </div>
      <div className="rounded-xl border p-3">
        <h3 className="mb-2 text-sm font-semibold">Remarks</h3>
        <p className="text-xs"><span className="text-muted-foreground">Class teacher: </span>{r?.classTeacherRemark || "-"}</p>
        <p className="mt-1 text-xs"><span className="text-muted-foreground">Principal: </span>{r?.adminRemark || "-"}</p>
      </div>
    </section>
  );
}

export function Signatures({ set, s }: { set: ResultSet; s: StudentResult }) {
  const teacher = set.sections.find((sec) => sec.id === s.sectionId)?.classTeacherName;
  const items = [teacher ? `Class teacher (${teacher})` : "Class teacher", "Guardian", "Principal"];
  return (
    <footer className="mt-6 grid grid-cols-3 gap-6 pt-8 text-center text-xs">
      {items.map((label) => (
        <div key={label} className="border-t border-foreground/60 pt-1.5 text-muted-foreground">{label}</div>
      ))}
      <p className="col-span-3 text-[10px] text-muted-foreground">
        {set.publishedAt ? `Published ${formatDate(set.publishedAt.toISOString().slice(0, 10))}. ` : ""}Computer-generated report card.
      </p>
    </footer>
  );
}
