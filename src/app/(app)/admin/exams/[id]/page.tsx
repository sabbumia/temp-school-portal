import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { ExamDetail } from "@/features/exams/exam-detail";
import { getExam, listExamClasses } from "@/features/exams/queries";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Exam detail" };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("exams.manage");
  const { id } = await params;
  const exam = await getExam(id);
  if (!exam) notFound();
  const examClasses = await listExamClasses(id);
  return (
    <>
      <PageHeader title={exam.name} description={`${exam.examType} · ${exam.sessionId}`} breadcrumbs={[{ label: "Exams", href: "/admin/exams" }, { label: exam.name }]} />
      <ExamDetail exam={exam} examClasses={examClasses} />
    </>
  );
}

export default function ExamDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<TableSkeleton />}><Content params={params} /></Suspense>;
}
