import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { getTeacherByUserId } from "@/features/dashboard/teacher-queries";
import { listTeacherSectionResults } from "@/features/results/queries";
import { TeacherResultsList } from "@/features/results/teacher-results-list";
import { requireRole } from "@/lib/guards";
import { getCurrentSession } from "@/lib/school";

export const metadata: Metadata = { title: "Section results" };

async function Content() {
  const user = await requireRole("teacher", "marks.view");
  const [teacher, session] = await Promise.all([getTeacherByUserId(user.id), getCurrentSession()]);
  const header = <PageHeader title="Section results" description="Results of the sections where you are the class teacher." breadcrumbs={[{ label: "Results" }]} />;
  if (!teacher || !session) {
    return <>{header}<EmptyState title="Nothing to show" description="Your teacher profile or the current session is not set up yet." /></>;
  }
  const rows = await listTeacherSectionResults(teacher.id, session.id);
  return <>{header}<TeacherResultsList rows={rows} /></>;
}

export default function TeacherResultsPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
