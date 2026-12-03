import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { TimetableManager } from "@/features/timetable/timetable-manager";
import { listPeriods, listEntries } from "@/features/timetable/queries";
import { listSessions, sectionOptions } from "@/features/academic/queries";
import { subjectOptions } from "@/features/academic/queries2";
import { teacherOptions } from "@/features/academic/queries2";
import { getCurrentSession } from "@/lib/school";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Timetable" };

async function Content() {
  await requirePermission("timetable.manage");
  const session = await getCurrentSession();
  const [periods, entries, sessions, subjects, teachers] = await Promise.all([listPeriods(), listEntries(), listSessions(), subjectOptions(), teacherOptions()]);
  const sections = session ? await sectionOptions(session.id) : [];
  return (
    <>
      <PageHeader title="Timetable" description="Manage periods and class routines." breadcrumbs={[{ label: "Timetable" }]} />
      <TimetableManager periods={periods} entries={entries} sessions={sessions} sections={sections} subjects={subjects} teachers={teachers} />
    </>
  );
}

export default function TimetablePage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
