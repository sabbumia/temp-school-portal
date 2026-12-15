import { fmtGpa, fmtMarks, fmtPercent } from "./stats";
import type { ResultSet, StudentResult, SubjectStat } from "./types";
import { GradeChip } from "./ui-bits";

const STATUS_NOTE: Record<string, string> = { absent: "Absent", exempt: "Exempt", pending: "Pending" };

const th = "px-2 py-2";

export function SubjectTable({ set, s, stats }: { set: ResultSet; s: StudentResult; stats: Record<string, SubjectStat> }) {
  const fail = new Set(set.bands.filter((b) => b.isFail).map((b) => b.gradeLabel));
  return (
    <section className="overflow-x-auto rounded-xl border">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-3 py-2">Subject</th>
            <th className={`${th} text-right`}>Full</th>
            <th className={`${th} text-right`}>Pass</th>
            <th className={`${th} text-right`}>Obtained</th>
            <th className={`${th} text-right`}>%</th>
            <th className={`${th} text-center`}>Grade</th>
            <th className={`${th} text-right`}>GP</th>
            <th className={`${th} text-right`}>Highest</th>
            <th className={`${th} text-right`}>Avg</th>
            <th className={`${th} text-center`}>Status</th>
          </tr>
        </thead>
        <tbody>
          {set.subjects.map((sub) => {
            const c = s.cells[sub.id];
            const st = stats[sub.id];
            const scored = c?.markStatus === "scored" && c.marks !== null;
            const pct = scored && sub.fullMarks > 0 ? ((c.marks as number) / sub.fullMarks) * 100 : null;
            const note = c && !scored ? STATUS_NOTE[c.markStatus] ?? c.markStatus : null;
            const avg = st?.average !== null && st?.average !== undefined ? Math.round(st.average * 10) / 10 : null;
            return (
              <tr key={sub.id} className="border-t">
                <td className="px-3 py-2 font-medium">
                  {sub.name}
                  {sub.isOptional && <span className="ml-1 text-[11px] font-normal text-muted-foreground">(optional)</span>}
                  {!sub.countsInTotal && <span className="ml-1 text-[11px] font-normal text-muted-foreground">(not in total)</span>}
                </td>
                <td className={`tabular ${th} text-right`}>{fmtMarks(sub.fullMarks)}</td>
                <td className={`tabular ${th} text-right text-muted-foreground`}>{fmtMarks(sub.passMarks)}</td>
                <td className={`tabular ${th} text-right font-semibold`}>{scored ? fmtMarks(c.marks) : note ?? "-"}</td>
                <td className={`tabular ${th} text-right`}>{fmtPercent(pct, 1)}</td>
                <td className={`${th} text-center`}><GradeChip label={c?.gradeLabel} failLabels={fail} /></td>
                <td className={`tabular ${th} text-right`}>{fmtGpa(c?.gradePoint)}</td>
                <td className={`tabular ${th} text-right text-muted-foreground`}>{fmtMarks(st?.highest)}</td>
                <td className={`tabular ${th} text-right text-muted-foreground`}>{fmtMarks(avg)}</td>
                <td className={`${th} text-center text-xs font-medium`}>
                  {c?.isPass === true ? <span className="text-success">Pass</span> : c?.isPass === false ? <span className="text-destructive">Fail</span> : <span className="text-muted-foreground">-</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="border-t-2 bg-muted/40 font-semibold">
          <tr>
            <td className="px-3 py-2">Total</td>
            <td className={`tabular ${th} text-right`}>{fmtMarks(s.totalFullMarks)}</td>
            <td />
            <td className={`tabular ${th} text-right`}>{fmtMarks(s.totalMarks)}</td>
            <td className={`tabular ${th} text-right`}>{fmtPercent(s.percentage, 1)}</td>
            <td className={`${th} text-center`}><GradeChip label={s.gradeLabel} failLabels={fail} /></td>
            <td className={`tabular ${th} text-right`}>{fmtGpa(s.gpa)}</td>
            <td colSpan={3} />
          </tr>
        </tfoot>
      </table>
    </section>
  );
}
