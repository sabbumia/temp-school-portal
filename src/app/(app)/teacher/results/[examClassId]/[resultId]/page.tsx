import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { FormSkeleton } from "@/components/shared/skeletons";
import { getTeacherByUserId } from "@/features/dashboard/teacher-queries";
import { PrintButton } from "@/features/results/print-button";
import { loadResultView } from "@/features/results/queries";
import { ReportCard } from "@/features/results/report-card";
import { requireRole } from "@/lib/guards";

export const metadata: Metadata = { title: "Report card" };

const UUID = /^[0-9a-f-]{36}$/i;

async function Content({ params }: { params: Promise<{ examClassId: string; resultId: string }> }) {
  const user = await requireRole("teacher", "marks.view");
  const { examClassId, resultId } = await params;
  const teacher = await getTeacherByUserId(user.id);
  if (!teacher || !UUID.test(examClassId) || !UUID.test(resultId)) notFound();

  const view = await loadResultView(examClassId, { role: "teacher", teacherId: teacher.id });
  const student = view?.set.students.find((s) => s.resultId === resultId);
  if (!view || !student) notFound();

  return (
    <>
      <PageHeader
        title={student.fullName}
        description={`Report card · ${view.set.exam.name} · ${view.set.classInfo.name} ${student.sectionName}`}
        breadcrumbs={[
          { label: "Results", href: "/teacher/results" },
          { label: `${view.set.classInfo.name} ${student.sectionName}`, href: `/teacher/results/${examClassId}?section=${student.sectionId}` },
          { label: student.fullName },
        ]}
        actions={<PrintButton />}
      />
      <ReportCard set={view.set} student={student} stats={view.sectionStats[student.sectionId] ?? {}} sectionSize={view.sectionSizes[student.sectionId] ?? 0} classSize={view.classSize} />
    </>
  );
}

export default function TeacherReportCardPage({ params }: { params: Promise<{ examClassId: string; resultId: string }> }) {
  return <Suspense fallback={<FormSkeleton />}><Content params={params} /></Suspense>;
}
