import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { fmtPercent } from "./stats";
import type { listTeacherSectionResults } from "./queries";
import { Bar, toneForRate } from "./ui-bits";

type Row = Awaited<ReturnType<typeof listTeacherSectionResults>>[number];

/** One card per exam and section the teacher is class teacher of. */
export function TeacherResultsList({ rows }: { rows: Row[] }) {
  if (rows.length === 0) {
    return (
      <EmptyState
        title="No results to show"
        description="Section results appear here once marks are calculated for a section where you are the class teacher."
      />
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {rows.map((r) => {
        const rate = r.total > 0 ? (r.passed / r.total) * 100 : null;
        return (
          <Link
            key={`${r.examClassId}-${r.sectionId}`}
            href={`/teacher/results/${r.examClassId}?section=${r.sectionId}`}
            className="group panel-shadow block rounded-2xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate font-semibold">{r.examName}</h3>
                <p className="text-xs text-muted-foreground">{r.className} · Section {r.sectionName}</p>
              </div>
              <StatusBadge status={r.status} />
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div><dt className="text-[11px] uppercase text-muted-foreground">Students</dt><dd className="tabular text-lg font-semibold">{r.total}</dd></div>
              <div><dt className="text-[11px] uppercase text-muted-foreground">Avg %</dt><dd className="tabular text-lg font-semibold">{fmtPercent(r.avgPercent === null ? null : Number(r.avgPercent), 1)}</dd></div>
              <div><dt className="text-[11px] uppercase text-muted-foreground">Top %</dt><dd className="tabular text-lg font-semibold">{fmtPercent(r.topPercent === null ? null : Number(r.topPercent), 1)}</dd></div>
            </dl>
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-xs text-muted-foreground"><span>Pass rate</span><span className="tabular">{r.passed}/{r.total} · {fmtPercent(rate, 0)}</span></div>
              <Bar value={rate} tone={toneForRate(rate)} />
            </div>
            <p className="mt-3 flex items-center gap-1 text-xs font-medium text-primary">
              Open section result <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </p>
          </Link>
        );
      })}
    </div>
  );
}
