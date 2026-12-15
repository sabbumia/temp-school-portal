import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { TeacherAttendanceGrid } from "@/features/attendance/teacher-attendance-grid";
import { activeTeachers, teacherAttendanceForDate } from "@/features/attendance/queries2";
import { requirePermission } from "@/lib/guards";
import { todayIn } from "@/lib/dates";
import { getTimezone } from "@/lib/settings";

export const metadata: Metadata = { title: "Teacher attendance" };

async function Content() {
  await requirePermission("teacher_attendance.manage");
  const today = todayIn(await getTimezone());
  const [teachers, existing] = await Promise.all([activeTeachers(), teacherAttendanceForDate(today)]);
  return (
    <>
      <PageHeader title="Teacher attendance" description="Mark daily staff attendance." breadcrumbs={[{ label: "Attendance" }]} />
      <TeacherAttendanceGrid teachers={teachers} existing={existing} today={today} />
    </>
  );
}

export default function TeacherAttendancePage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
