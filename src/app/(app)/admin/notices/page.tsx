import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { NoticeList } from "@/features/notices/notice-list-admin";
import { listNotices } from "@/features/notices/queries";
import { classOptions } from "@/features/academic/queries";
import { sectionOptions } from "@/features/academic/queries";
import { getCurrentSession } from "@/lib/school";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Notices" };

async function Content() {
  await requirePermission("notices.manage");
  const session = await getCurrentSession();
  const [notices, classes] = await Promise.all([listNotices(), classOptions()]);
  const sections = session ? await sectionOptions(session.id) : [];
  return (
    <>
      <PageHeader title="Notices" description="Create and manage school notices with audience targeting." breadcrumbs={[{ label: "Notices" }]} />
      <NoticeList notices={notices} classes={classes} sections={sections} />
    </>
  );
}

export default function NoticesPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
