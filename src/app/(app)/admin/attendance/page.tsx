import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { AdminAttendanceView } from "@/features/attendance/admin-attendance-view";
import { dailyAttendanceSummary } from "@/features/attendance/queries";
import { getCurrentSession } from "@/lib/school";
import { requirePermission } from "@/lib/guards";
import { todayIn } from "@/lib/dates";
import { getTimezone } from "@/lib/settings";

export const metadata: Metadata = { title: "Student attendance" };

async function Content() {
  // School-wide figures across every section, plus the correction controls in
  // the view below. `attendance.view` is a teacher default and would be too
  // loose here, so this page and its query-actions both require the stricter key.
  await requirePermission("attendance.correct");
  const session = await getCurrentSession();
  const today = todayIn(await getTimezone());
  const summary = session ? await dailyAttendanceSummary(session.id, today) : [];
  return (
    <>
      <PageHeader title="Student attendance" description="Daily attendance summary across all sections." breadcrumbs={[{ label: "Attendance" }]} />
      <AdminAttendanceView summary={summary} today={today} sessionId={session?.id ?? null} />
    </>
  );
}

export default function AdminAttendancePage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
