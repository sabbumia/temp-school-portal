import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { SessionList } from "@/features/academic/session-list";
import { listSessions } from "@/features/academic/queries";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Academic sessions" };

async function Content() {
  await requirePermission("academic.sessions.manage");
  const sessions = await listSessions();
  return (
    <>
      <PageHeader title="Academic sessions" description="Create and manage academic years." breadcrumbs={[{ label: "Academic" }, { label: "Sessions" }]} />
      <SessionList sessions={sessions} />
    </>
  );
}

export default function SessionsPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
