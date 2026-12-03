import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { EventList } from "@/features/attendance/event-list";
import { listEvents } from "@/features/attendance/queries2";
import { listSessions } from "@/features/academic/queries";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Academic events" };

async function Content() {
  await requirePermission("academic.sessions.manage");
  const [events, sessions] = await Promise.all([listEvents(), listSessions()]);
  return (
    <>
      <PageHeader title="Academic events" description="Holidays, exams and school events." breadcrumbs={[{ label: "Attendance" }, { label: "Events" }]} />
      <EventList events={events} sessions={sessions} />
    </>
  );
}

export default function EventsPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
