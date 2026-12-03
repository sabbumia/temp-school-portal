import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { StudentFeesView } from "@/features/fees/student-fees-view";
import { studentDueList, listPayments } from "@/features/fees/queries";
import { studentIdForUser } from "@/features/students/own";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "My fees" };

async function Content() {
  const user = await requirePermission("fees.view");
  const studentId = await studentIdForUser(user.id);
  if (!studentId) return <PageHeader title="My fees" description="Your student profile is not linked." breadcrumbs={[{ label: "Fees" }]} />;
  const [dues, payments] = await Promise.all([studentDueList(studentId), listPayments(studentId)]);
  return (
    <>
      <PageHeader title="My fees" description="Outstanding fees and payment history." breadcrumbs={[{ label: "Fees" }]} />
      <StudentFeesView dues={dues} payments={payments} />
    </>
  );
}

export default function StudentFeesPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
