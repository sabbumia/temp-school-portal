import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { ClassSubjectList } from "@/features/academic/class-subject-list";
import { listClassSubjects } from "@/features/academic/queries2";
import { listSessions, classOptions } from "@/features/academic/queries";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Class subjects" };

async function Content() {
  await requirePermission("subjects.manage");
  const [rows, sessions, classes] = await Promise.all([listClassSubjects(), listSessions(), classOptions()]);
  return (
    <>
      <PageHeader title="Class subjects" description="Assign subjects to classes per session with marks configuration." breadcrumbs={[{ label: "Academic" }, { label: "Class subjects" }]} />
      <ClassSubjectList rows={rows} sessions={sessions} classes={classes} />
    </>
  );
}

export default function ClassSubjectsPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
