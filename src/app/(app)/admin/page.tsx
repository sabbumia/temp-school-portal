import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { DashboardSkeleton } from "@/components/shared/skeletons";
import { AdminDashboard } from "@/features/dashboard/admin-dashboard";
import { getAdminDashboard } from "@/features/dashboard/admin-queries";
import { effectivePermissions } from "@/lib/authorize";
import { todayIn } from "@/lib/dates";
import { requireRole } from "@/lib/guards";
import { isPermissionKey } from "@/lib/permissions";
import { getTimezone } from "@/lib/settings";

export const metadata: Metadata = { title: "Admin dashboard" };

async function Content() {
  const user = await requireRole("admin", "dashboard.view");
  const [permissions, timezone] = await Promise.all([effectivePermissions(user), getTimezone()]);
  const data = await getAdminDashboard(todayIn(timezone));
  return (
    <>
      <PageHeader title={`Welcome, ${user.name}`} description="School overview for today." />
      <AdminDashboard data={data} can={(key) => isPermissionKey(key) && permissions.has(key)} />
    </>
  );
}

export default function AdminHomePage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Content />
    </Suspense>
  );
}
