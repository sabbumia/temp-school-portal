import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { SubjectList } from "@/features/academic/subject-list";
import { listSubjects } from "@/features/academic/queries2";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Subjects" };

async function Content() {
  await requirePermission("subjects.manage");
  const rows = await listSubjects();
  return (
    <>
      <PageHeader title="Subjects" description="Manage the subject catalogue." breadcrumbs={[{ label: "Academic" }, { label: "Subjects" }]} />
      <SubjectList rows={rows} />
    </>
  );
}

export default function SubjectsPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
