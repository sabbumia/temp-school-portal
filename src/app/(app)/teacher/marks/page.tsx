import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { FormSkeleton } from "@/components/shared/skeletons";
import { MarksGrid } from "@/features/exams/marks-grid";
import { marksGridData } from "@/features/exams/queries";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Enter marks" };

async function Content({ searchParams }: { searchParams: Promise<{ examClass?: string }> }) {
  await requirePermission("marks.enter");
  const { examClass } = await searchParams;
  const data = examClass ? await marksGridData(examClass) : null;
  return (
    <>
      <PageHeader title="Enter marks" description="Select an exam class to enter marks." breadcrumbs={[{ label: "Marks" }]} />
      <MarksGrid data={data} />
    </>
  );
}

export default function MarksPage({ searchParams }: { searchParams: Promise<{ examClass?: string }> }) {
  return <Suspense fallback={<FormSkeleton />}><Content searchParams={searchParams} /></Suspense>;
}
