import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { FormSkeleton } from "@/components/shared/skeletons";
import { AttendanceGrid } from "@/features/attendance/attendance-grid";
import { teacherSections } from "@/features/attendance/queries";
import { getCurrentSession } from "@/lib/school";
import { getCurrentUser } from "@/lib/current-user";
import { getTeacherByUserId } from "@/features/dashboard/teacher-queries";
import { requirePermission } from "@/lib/guards";
import { todayIn } from "@/lib/dates";
import { getTimezone } from "@/lib/settings";

export const metadata: Metadata = { title: "Mark attendance" };

async function Content() {
  const user = await requirePermission("attendance.mark");
  const session = await getCurrentSession();
  if (!session) return <PageHeader title="Mark attendance" description="No current session." breadcrumbs={[{ label: "Attendance" }]} />;
  const teacher = await getTeacherByUserId(user.id);
  if (!teacher) return <PageHeader title="Mark attendance" description="Your teacher profile is not linked." breadcrumbs={[{ label: "Attendance" }]} />;
  const sections = await teacherSections(teacher.id, session.id);
  const today = todayIn(await getTimezone());
  return (
    <>
      <PageHeader title="Mark attendance" description={`${session.name} · Choose a section and date.`} breadcrumbs={[{ label: "Attendance" }]} />
      <AttendanceGrid sections={sections} today={today} />
    </>
  );
}

export default function TeacherAttendancePage() {
  return <Suspense fallback={<FormSkeleton />}><Content /></Suspense>;
}
