import Link from "next/link";
import { ArrowRight, BookOpenCheck, Percent, ShieldCheck, Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { fmtPercent } from "./stats";
import type { listAdminResults } from "./queries";
import { Bar, toneForRate } from "./ui-bits";

type Row = Awaited<ReturnType<typeof listAdminResults>>[number];

function groupByExam(rows: Row[]) {
  const map = new Map<string, { examId: string; examName: string; sessionName: string; examType: string; rows: Row[] }>();
  for (const r of rows) {
    const g = map.get(r.examId) ?? { examId: r.examId, examName: r.examName, sessionName: r.sessionName, examType: r.examType, rows: [] };
    g.rows.push(r);
    map.set(r.examId, g);
  }
  return [...map.values()];
}

/** Overview tiles plus class cards grouped by exam. */
export function AdminResultsList({ rows }: { rows: Row[] }) {
  if (rows.length === 0) {
    return <EmptyState title="No exam results match" description="Try clearing the filters, or calculate results from the exam page first." />;
  }
  const total = rows.reduce((a, r) => a + r.total, 0);
  const passed = rows.reduce((a, r) => a + r.passed, 0);
  const published = rows.filter((r) => r.status === "published").length;
  const weighted = rows.reduce((a, r) => a + (r.avgPercent === null ? 0 : Number(r.avgPercent) * r.total), 0);
  const groups = groupByExam(rows);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Class results" value={rows.length} hint={`${published} published`} icon={<BookOpenCheck />} />
        <StatCard label="Students graded" value={total} icon={<Users />} tone="info" />
        <StatCard label="Overall pass rate" value={fmtPercent(total ? (passed / total) * 100 : null, 1)} hint={`${passed} of ${total} passed`} icon={<ShieldCheck />} tone="success" />
        <StatCard label="Average percentage" value={fmtPercent(total ? weighted / total : null, 1)} icon={<Percent />} tone="warning" />
      </div>

      {groups.map((g) => (
        <section key={g.examId} className="space-y-3">
          <div className="flex flex-wrap items-baseline gap-2 border-b pb-1.5">
            <h2 className="text-base font-semibold">{g.examName}</h2>
            <span className="text-xs text-muted-foreground">Session {g.sessionName} · {g.rows.length} class{g.rows.length > 1 ? "es" : ""}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {g.rows.map((r) => {
              const rate = r.total > 0 ? (r.passed / r.total) * 100 : null;
              return (
                <Link
                  key={r.examClassId}
                  href={`/admin/results/${r.examClassId}`}
                  className="group panel-shadow block rounded-2xl border bg-card p-3.5 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold">{r.className}</h3>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="tabular mt-2 text-2xl font-bold leading-none">{fmtPercent(r.avgPercent === null ? null : Number(r.avgPercent), 1)}</p>
                  <p className="text-xs text-muted-foreground">average · top {fmtPercent(r.topPercent === null ? null : Number(r.topPercent), 1)}</p>
                  <div className="mt-2.5">
                    <div className="mb-1 flex justify-between text-xs text-muted-foreground"><span>Pass rate</span><span className="tabular">{r.passed}/{r.total}</span></div>
                    <Bar value={rate} tone={toneForRate(rate)} />
                  </div>
                  <p className="mt-2.5 flex items-center gap-1 text-xs font-medium text-primary">
                    Open results <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
