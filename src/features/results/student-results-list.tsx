import Link from "next/link";
import { ArrowRight, Award, ListChecks, TrendingUp } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { formatDate } from "@/lib/dates";
import { fmtGpa, fmtMarks, fmtPercent, ordinal } from "./stats";
import type { listStudentResults } from "./queries";
import { Bar, ResultBadge, toneForRate } from "./ui-bits";

type Row = Awaited<ReturnType<typeof listStudentResults>>[number];

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="tabular text-sm font-semibold">{value}</dd>
    </div>
  );
}

/** Summary cards: each one opens the full report card. */
export function StudentResultsList({ rows, basePath }: { rows: Row[]; basePath: string }) {
  if (rows.length === 0) {
    return <EmptyState title="No published results yet" description="Your results appear here as soon as the school publishes them." />;
  }
  const percents = rows.map((r) => Number(r.percentage));
  const best = Math.max(...percents);
  const avg = percents.reduce((a, b) => a + b, 0) / percents.length;
  const latest = rows[0];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Exams published" value={rows.length} icon={<ListChecks />} />
        <StatCard label="Average percentage" value={fmtPercent(avg, 1)} icon={<TrendingUp />} tone="info" />
        <StatCard label="Best percentage" value={fmtPercent(best, 1)} hint={`Latest: ${latest.examName}`} icon={<Award />} tone="success" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {rows.map((r) => {
          const pct = Number(r.percentage);
          return (
            <Link
              key={r.resultId}
              href={`${basePath}/${r.examClassId}`}
              className="group panel-shadow block rounded-2xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-ring"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate font-semibold">{r.examName}</h3>
                  <p className="text-xs text-muted-foreground">
                    {r.className} · Section {r.sectionName} · {r.sessionName}
                  </p>
                </div>
                <ResultBadge status={r.resultStatus} />
              </div>

              <div className="mt-3 flex items-end justify-between gap-3">
                <div>
                  <p className="tabular text-3xl font-bold leading-none">{fmtPercent(pct, 1)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {fmtMarks(Number(r.totalMarks))} / {fmtMarks(Number(r.totalFullMarks))} marks
                  </p>
                </div>
                <span className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-lg font-bold text-primary ring-1 ring-primary/20">{r.gradeLabel ?? "-"}</span>
              </div>
              <Bar value={pct} tone={toneForRate(pct)} className="mt-3" />

              <dl className="mt-3 grid grid-cols-3 gap-2">
                <Stat label="GPA" value={fmtGpa(r.gpa === null ? null : Number(r.gpa))} />
                <Stat label="Position" value={r.positionInClass ? `${ordinal(r.positionInClass)} / ${r.classSize}` : "-"} />
                <Stat label="Published" value={r.publishedAt ? formatDate(r.publishedAt.toISOString().slice(0, 10)) : "-"} />
              </dl>

              <p className="mt-3 flex items-center gap-1 text-xs font-medium text-primary">
                View full report card <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
