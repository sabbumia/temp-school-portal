import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { listStudentResults } from "@/features/results/queries";
import { StudentResultsList } from "@/features/results/student-results-list";
import { studentIdForUser } from "@/features/students/own";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "My results" };

async function Content() {
  const user = await requirePermission("marks.view");
  const studentId = await studentIdForUser(user.id);
  if (!studentId) return <PageHeader title="My results" description="Your student profile is not linked." breadcrumbs={[{ label: "Results" }]} />;

  const results = await listStudentResults(studentId);

  return (
    <>
      <PageHeader title="My results" description="Published exam results. Open an exam to see your full report card." breadcrumbs={[{ label: "Results" }]} />
      <StudentResultsList rows={results} basePath="/student/results" />
    </>
  );
}

export default function StudentResultsPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}