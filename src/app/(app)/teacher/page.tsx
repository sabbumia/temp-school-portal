import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { DashboardSkeleton } from "@/components/shared/skeletons";
import { TeacherDashboard } from "@/features/dashboard/teacher-dashboard";
import { getTeacherDashboard } from "@/features/dashboard/teacher-queries";
import { todayIn } from "@/lib/dates";
import { requireRole } from "@/lib/guards";
import { getTimezone } from "@/lib/settings";

export const metadata: Metadata = { title: "Teacher dashboard" };

async function Content() {
  const user = await requireRole("teacher", "dashboard.view");
  const timezone = await getTimezone();
  const data = await getTeacherDashboard(user.id, todayIn(timezone));
  return (
    <>
      <PageHeader title={`Welcome, ${user.name}`} description="Your day at a glance." />
      <TeacherDashboard data={data} />
    </>
  );
}

export default function TeacherHomePage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Content />
    </Suspense>
  );
}
