import { Trophy } from "lucide-react";
import { fmtPercent, ordinal } from "./stats";
import { GradeDistribution, NeedsSupport, SheetKpis } from "./sheet-overview";
import { MarksMatrix } from "./sheet-matrix";
import { SubjectAnalysis } from "./sheet-subjects";
import type { ResultSet, StudentResult, SubjectStat } from "./types";

function TopPerformers({ students }: { students: StudentResult[] }) {
  const top = [...students]
    .filter((s) => s.resultStatus === "pass")
    .sort((a, b) => b.percentage - a.percentage)
    .slice(0, 5);
  return (
    <section className="break-inside-avoid rounded-xl border p-3">
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><Trophy className="size-4 text-warning" aria-hidden /> Top performers</h3>
      {top.length === 0 ? (
        <p className="text-xs text-muted-foreground">No passing students yet.</p>
      ) : (
        <ol className="divide-y text-xs">
          {top.map((s) => (
            <li key={s.resultId} className="flex items-center justify-between gap-2 py-1.5">
              <span className="min-w-0 truncate">
                <span className="tabular mr-1.5 inline-block w-7 font-semibold text-primary">{ordinal(s.sectionPosition)}</span>
                {s.fullName}
              </span>
              <span className="tabular shrink-0 font-medium">{fmtPercent(s.percentage, 1)} · {s.gradeLabel ?? "-"}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/**
 * The whole-section result sheet used by class teachers and admins:
 * KPIs, grade distribution, top performers, who needs support, subject
 * analysis and the full marks matrix.
 */
export function SectionSheet({
  set,
  students,
  stats,
  cardHref,
  canRemark,
}: {
  set: ResultSet;
  students: StudentResult[];
  stats: Record<string, SubjectStat>;
  cardHref: (s: StudentResult) => string;
  canRemark: boolean;
}) {
  return (
    <div className="space-y-4">
      <SheetKpis students={students} />
      <div className="grid gap-3 lg:grid-cols-3">
        <GradeDistribution students={students} bands={set.bands} />
        <TopPerformers students={students} />
        <NeedsSupport students={students} />
      </div>
      <SubjectAnalysis subjects={set.subjects} stats={stats} />
      <MarksMatrix set={set} students={students} cardHref={cardHref} canRemark={canRemark} />
    </div>
  );
}
