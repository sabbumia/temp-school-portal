import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { LeavePanel } from "@/features/attendance/leave-panel";
import { listLeaveRequests } from "@/features/attendance/queries2";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Leave requests" };

async function Content() {
  await requirePermission("leave.approve");
  const requests = await listLeaveRequests();
  return (
    <>
      <PageHeader title="Leave requests" description="Approve or reject teacher leave requests." breadcrumbs={[{ label: "Attendance" }, { label: "Leave" }]} />
      <LeavePanel requests={requests} isAdmin />
    </>
  );
}

export default function AdminLeavePage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
