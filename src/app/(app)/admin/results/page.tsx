import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { classOptions, listSessions } from "@/features/academic/queries";
import { listExams } from "@/features/exams/queries";
import { AdminResultFilters } from "@/features/results/admin-filters";
import { AdminResultsList } from "@/features/results/admin-results-list";
import { listAdminResults } from "@/features/results/queries";
import { requireRole } from "@/lib/guards";
import type { RawSearchParams } from "@/lib/list-params";
import { getCurrentSession } from "@/lib/school";

export const metadata: Metadata = { title: "Results" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const UUID = /^[0-9a-f-]{36}$/i;
const STATUSES = ["draft", "marks_entry", "completed", "published"];

async function Content({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  await requireRole("admin", "exams.manage");
  const raw = await searchParams;
  const [sessions, classes, current] = await Promise.all([listSessions(), classOptions(), getCurrentSession()]);

  // Unknown ids and statuses are dropped, so a hand-edited URL can never break the query.
  const sessionParam = first(raw.session);
  const hasFilter = ["session", "exam", "class", "status"].some((k) => first(raw[k]));
  const session = UUID.test(sessionParam) ? sessionParam : hasFilter ? "" : current?.id ?? "";
  const exam = UUID.test(first(raw.exam)) ? first(raw.exam) : "";
  const classId = UUID.test(first(raw.class)) ? first(raw.class) : "";
  const status = STATUSES.includes(first(raw.status)) ? first(raw.status) : "";

  const [exams, rows] = await Promise.all([
    listExams(session || undefined),
    listAdminResults({ sessionId: session || undefined, examId: exam || undefined, classId: classId || undefined, status: status || undefined }),
  ]);

  return (
    <>
      <PageHeader title="Results" description="Every class result at a glance. Open a class to see section sheets and report cards." breadcrumbs={[{ label: "Results" }]} />
      <AdminResultFilters
        sessions={sessions.map((s) => ({ id: s.id, name: s.name }))}
        exams={exams.map((e) => ({ id: e.id, name: e.name }))}
        classes={classes}
        values={{ session, exam, class: classId, status }}
      />
      <AdminResultsList rows={rows} />
    </>
  );
}

export default function AdminResultsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <Suspense fallback={<TableSkeleton />}><Content searchParams={searchParams} /></Suspense>;
}
