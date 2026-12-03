import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { AdminAttendanceView } from "@/features/attendance/admin-attendance-view";
import { dailyAttendanceSummary } from "@/features/attendance/queries";
import { getCurrentSession } from "@/lib/school";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Student attendance" };

async function Content() {
  await requirePermission("attendance.view");
  const session = await getCurrentSession();
  const today = new Date().toISOString().slice(0, 10);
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
