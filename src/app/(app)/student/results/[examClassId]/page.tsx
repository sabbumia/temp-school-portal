import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { FormSkeleton } from "@/components/shared/skeletons";
import { loadResultView } from "@/features/results/queries";
import { PrintButton } from "@/features/results/print-button";
import { ReportCard } from "@/features/results/report-card";
import { studentIdForUser } from "@/features/students/own";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Report card" };

async function Content({ params }: { params: Promise<{ examClassId: string }> }) {
  const user = await requirePermission("marks.view");
  const { examClassId } = await params;
  const studentId = await studentIdForUser(user.id);
  if (!studentId || !/^[0-9a-f-]{36}$/i.test(examClassId)) notFound();

  // The loader only ever returns this student's own, published row.
  const view = await loadResultView(examClassId, { role: "student", studentId });
  if (!view) notFound();
  const student = view.set.students[0];

  return (
    <>
      <PageHeader
        title={view.set.exam.name}
        description={`Report card · ${view.set.classInfo.name} · Session ${view.set.session.name}`}
        breadcrumbs={[{ label: "Results", href: "/student/results" }, { label: view.set.exam.name }]}
        actions={<PrintButton />}
      />
      <ReportCard
        set={view.set}
        student={student}
        stats={view.sectionStats[student.sectionId] ?? {}}
        sectionSize={view.sectionSizes[student.sectionId] ?? 0}
        classSize={view.classSize}
      />
    </>
  );
}

export default function StudentReportCardPage({ params }: { params: Promise<{ examClassId: string }> }) {
  return <Suspense fallback={<FormSkeleton />}><Content params={params} /></Suspense>;
}
