import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { RolloverWizard } from "@/features/academic/rollover-wizard";
import { listSessions } from "@/features/academic/queries";
import { enrollmentCountsByClass } from "@/features/academic/queries2";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Rollover" };

async function Content() {
  await requirePermission("students.promote");
  const sessions = await listSessions();
  const current = sessions.find((s) => s.isCurrent);
  const counts = current ? await enrollmentCountsByClass(current.id) : [];
  return (
    <>
      <PageHeader title="Year-end rollover" description="Promote students to the next academic session." breadcrumbs={[{ label: "Academic" }, { label: "Rollover" }]} />
      <RolloverWizard sessions={sessions} currentSession={current ?? null} counts={counts} />
    </>
  );
}

export default function RolloverPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
