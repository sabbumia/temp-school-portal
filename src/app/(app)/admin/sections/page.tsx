import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { SectionList } from "@/features/academic/section-list";
import { listSections, listSessions, classOptions } from "@/features/academic/queries";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Sections" };

async function Content() {
  await requirePermission("sections.manage");
  const [rows, sessions, classes] = await Promise.all([listSections(), listSessions(), classOptions()]);
  return (
    <>
      <PageHeader title="Sections" description="Create sections within a session and class." breadcrumbs={[{ label: "Academic" }, { label: "Sections" }]} />
      <SectionList rows={rows} sessions={sessions} classes={classes} />
    </>
  );
}

export default function SectionsPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
