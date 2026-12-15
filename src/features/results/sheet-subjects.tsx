import { fmtMarks, fmtPercent } from "./stats";
import type { ResultSubject, SubjectStat } from "./types";
import { Bar, toneForRate } from "./ui-bits";

/** Per-subject analysis: how the group did in each subject, and who topped it. */
export function SubjectAnalysis({ subjects, stats }: { subjects: ResultSubject[]; stats: Record<string, SubjectStat> }) {
  return (
    <section className="overflow-x-auto rounded-xl border">
      <div className="border-b bg-muted/40 px-3 py-2">
        <h3 className="text-sm font-semibold">Subject analysis</h3>
      </div>
      <table className="w-full min-w-[680px] text-sm">
        <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-3 py-2">Subject</th>
            <th className="px-2 py-2 text-right">Full</th>
            <th className="px-2 py-2 text-right">Highest</th>
            <th className="px-2 py-2 text-right">Lowest</th>
            <th className="px-2 py-2 text-right">Average</th>
            <th className="px-2 py-2 text-right">Passed</th>
            <th className="px-2 py-2 text-right">Failed</th>
            <th className="px-2 py-2 text-right">Absent</th>
            <th className="w-32 px-2 py-2">Pass rate</th>
          </tr>
        </thead>
        <tbody>
          {subjects.map((sub) => {
            const st = stats[sub.id];
            return (
              <tr key={sub.id} className="border-t">
                <td className="px-3 py-2 font-medium">
                  {sub.name}
                  {st && st.highestNames.length > 0 && (
                    <span className="block text-[11px] font-normal text-muted-foreground">Top: {st.highestNames.slice(0, 2).join(", ")}{st.highestNames.length > 2 ? ` +${st.highestNames.length - 2}` : ""}</span>
                  )}
                </td>
                <td className="tabular px-2 py-2 text-right text-muted-foreground">{fmtMarks(sub.fullMarks)}</td>
                <td className="tabular px-2 py-2 text-right font-semibold text-success">{fmtMarks(st?.highest)}</td>
                <td className="tabular px-2 py-2 text-right text-destructive">{fmtMarks(st?.lowest)}</td>
                <td className="tabular px-2 py-2 text-right">{fmtMarks(st?.average !== null && st?.average !== undefined ? Math.round(st.average * 10) / 10 : null)}</td>
                <td className="tabular px-2 py-2 text-right">{st?.passed ?? 0}</td>
                <td className="tabular px-2 py-2 text-right">{st?.failed ?? 0}</td>
                <td className="tabular px-2 py-2 text-right text-muted-foreground">{st?.absent ?? 0}</td>
                <td className="px-2 py-2">
                  <div className="flex items-center gap-2">
                    <Bar value={st?.passRate ?? null} tone={toneForRate(st?.passRate ?? null)} />
                    <span className="tabular w-10 shrink-0 text-right text-xs">{fmtPercent(st?.passRate, 0)}</span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
