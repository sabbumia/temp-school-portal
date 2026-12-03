import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { ClassList } from "@/features/academic/class-list";
import { listClasses } from "@/features/academic/queries";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Classes" };

async function Content() {
  await requirePermission("classes.manage");
  const rows = await listClasses();
  return (
    <>
      <PageHeader title="Classes" description="Manage class levels and promotion paths." breadcrumbs={[{ label: "Academic" }, { label: "Classes" }]} />
      <ClassList rows={rows} />
    </>
  );
}

export default function ClassesPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
