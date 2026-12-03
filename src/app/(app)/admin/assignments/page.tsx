import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { AssignmentList } from "@/features/academic/assignment-list";
import { listAssignments } from "@/features/academic/queries2";
import { listSessions } from "@/features/academic/queries";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Teacher assignments" };

async function Content() {
  await requirePermission("assignments.manage");
  const [rows, sessions] = await Promise.all([listAssignments(), listSessions()]);
  return (
    <>
      <PageHeader title="Teacher assignments" description="Assign teachers to sections and subjects." breadcrumbs={[{ label: "Academic" }, { label: "Assignments" }]} />
      <AssignmentList rows={rows} sessions={sessions} />
    </>
  );
}

export default function AssignmentsPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
