import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { ReportsView } from "@/features/reports/reports-view";
import { classListReport, feeCollectionReport } from "@/features/reports/queries";
import { listSessions, classOptions, sectionOptions } from "@/features/academic/queries";
import { getCurrentSession } from "@/lib/school";
import { requirePermission } from "@/lib/guards";
import { addDays, todayIn } from "@/lib/dates";
import { getTimezone } from "@/lib/settings";

export const metadata: Metadata = { title: "Reports" };

async function Content() {
  await requirePermission("reports.view");
  const session = await getCurrentSession();
  const [sessions, classes] = await Promise.all([listSessions(), classOptions()]);
  const sections = session ? await sectionOptions(session.id) : [];
  const today = todayIn(await getTimezone());
  const monthAgo = addDays(today, -30);
  const classList = session ? await classListReport(session.id) : [];
  const feeCollection = await feeCollectionReport(monthAgo, today);
  return (
    <>
      <PageHeader title="Reports" description="Class lists, fee collection and attendance reports." breadcrumbs={[{ label: "Reports" }]} />
      <ReportsView classList={classList} feeCollection={feeCollection} sessions={sessions} classes={classes} sections={sections} />
    </>
  );
}

export default function ReportsPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
