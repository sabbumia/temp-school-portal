import { fmtGpa, fmtPercent, summarise } from "./stats";
import type { ResultSet } from "./types";
import { Bar, toneForRate } from "./ui-bits";

/** Side-by-side comparison of the sections of one class. */
export function SectionCompare({ set }: { set: ResultSet }) {
  const rows = set.sections.map((sec) => {
    const students = set.students.filter((s) => s.sectionId === sec.id);
    return { sec, sum: summarise(students) };
  });
  return (
    <section className="overflow-x-auto rounded-xl border">
      <div className="border-b bg-muted/40 px-3 py-2">
        <h3 className="text-sm font-semibold">Section comparison</h3>
      </div>
      <table className="w-full min-w-[640px] text-sm">
        <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-3 py-2">Section</th>
            <th className="px-2 py-2">Class teacher</th>
            <th className="px-2 py-2 text-right">Students</th>
            <th className="px-2 py-2 text-right">Passed</th>
            <th className="px-2 py-2 text-right">Failed</th>
            <th className="w-36 px-2 py-2">Pass rate</th>
            <th className="px-2 py-2 text-right">Avg %</th>
            <th className="px-2 py-2 text-right">Avg GPA</th>
            <th className="px-2 py-2">Topper</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ sec, sum }) => (
            <tr key={sec.id} className="border-t">
              <td className="px-3 py-2 font-medium">{sec.name}</td>
              <td className="px-2 py-2 text-muted-foreground">{sec.classTeacherName ?? "-"}</td>
              <td className="tabular px-2 py-2 text-right">{sum.total}</td>
              <td className="tabular px-2 py-2 text-right text-success">{sum.passed}</td>
              <td className="tabular px-2 py-2 text-right text-destructive">{sum.failed}</td>
              <td className="px-2 py-2">
                <div className="flex items-center gap-2">
                  <Bar value={sum.passRate} tone={toneForRate(sum.passRate)} />
                  <span className="tabular w-10 shrink-0 text-right text-xs">{fmtPercent(sum.passRate, 0)}</span>
                </div>
              </td>
              <td className="tabular px-2 py-2 text-right">{fmtPercent(sum.avgPercent, 1)}</td>
              <td className="tabular px-2 py-2 text-right">{fmtGpa(sum.avgGpa)}</td>
              <td className="px-2 py-2 text-xs">{sum.topperName ?? "-"} <span className="tabular text-muted-foreground">{sum.highestPercent === null ? "" : fmtPercent(sum.highestPercent, 1)}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
