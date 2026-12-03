import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { LeavePanel } from "@/features/attendance/leave-panel";
import { teacherLeaveRequests } from "@/features/attendance/queries2";
import { getTeacherByUserId } from "@/features/dashboard/teacher-queries";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Leave requests" };

async function Content() {
  const user = await requirePermission("leave.request");
  const teacher = await getTeacherByUserId(user.id);
  const requests = teacher ? await teacherLeaveRequests(teacher.id) : [];
  return (
    <>
      <PageHeader title="Leave requests" description="Request leave and view past requests." breadcrumbs={[{ label: "Attendance" }, { label: "Leave" }]} />
      <LeavePanel requests={requests} isAdmin={false} />
    </>
  );
}

export default function TeacherLeavePage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
