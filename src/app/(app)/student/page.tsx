import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardSkeleton } from "@/components/shared/skeletons";
import { StudentDashboard } from "@/features/dashboard/student-dashboard";
import { getStudentDashboard } from "@/features/dashboard/student-queries";
import { todayIn } from "@/lib/dates";
import { requireRole } from "@/lib/guards";
import { getTimezone } from "@/lib/settings";

export const metadata: Metadata = { title: "Student dashboard" };

async function Content() {
  const user = await requireRole("student", "dashboard.view");
  const timezone = await getTimezone();
  const data = await getStudentDashboard(user.id, todayIn(timezone));
  return (
    <>
      <StudentDashboard data={data} name={user.name} timeZone={timezone} />
    </>
  );
}

export default function StudentHomePage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Content />
    </Suspense>
  );
}
