import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Layers } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import { getTeacherByUserId } from "@/features/dashboard/teacher-queries";
import { BulkCards } from "@/features/results/bulk-cards";
import { PrintButton } from "@/features/results/print-button";
import { loadResultView } from "@/features/results/queries";
import { SectionSheet } from "@/features/results/section-sheet";
import { SectionTabs } from "@/features/results/section-tabs";
import { requireRole } from "@/lib/guards";
import type { RawSearchParams } from "@/lib/list-params";

export const metadata: Metadata = { title: "Section result" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const UUID = /^[0-9a-f-]{36}$/i;

async function Content({ params, searchParams }: { params: Promise<{ examClassId: string }>; searchParams: Promise<RawSearchParams> }) {
  const user = await requireRole("teacher", "marks.view");
  const { examClassId } = await params;
  const raw = await searchParams;
  const teacher = await getTeacherByUserId(user.id);
  if (!teacher || !UUID.test(examClassId)) notFound();

  // Only sections where this teacher is the class teacher come back.
  const view = await loadResultView(examClassId, { role: "teacher", teacherId: teacher.id });
  if (!view) notFound();

  const wanted = first(raw.section);
  const section = view.set.sections.find((s) => s.id === wanted) ?? view.set.sections[0];
  const students = view.set.students.filter((s) => s.sectionId === section.id);
  const base = `/teacher/results/${examClassId}`;
  const cards = first(raw.view) === "cards";

  return (
    <>
      <PageHeader
        title={`${view.set.exam.name} · ${view.set.classInfo.name} ${section.name}`}
        description={cards ? `All report cards (${students.length}). Use Print / Save PDF to export them.` : `Session ${view.set.session.name} · ${students.length} students · ${view.set.scaleName}`}
        breadcrumbs={[{ label: "Results", href: "/teacher/results" }, { label: `${view.set.classInfo.name} ${section.name}` }]}
        actions={
          <>
            {cards ? (
              <Button variant="outline" nativeButton={false} render={<Link href={`${base}?section=${section.id}`} />}>Back to sheet</Button>
            ) : (
              <Button variant="outline" nativeButton={false} render={<Link href={`${base}?section=${section.id}&view=cards`} />}><Layers className="size-4" aria-hidden /> All report cards</Button>
            )}
            <PrintButton label={cards ? "Print / Save PDF" : "Print sheet"} />
          </>
        }
      />
      {view.set.sections.length > 1 && <SectionTabs basePath={base} sections={view.set.sections} sizes={view.sectionSizes} active={section.id} />}
      {cards ? (
        <BulkCards view={view} sectionId={section.id} />
      ) : (
        <SectionSheet set={view.set} students={students} stats={view.sectionStats[section.id] ?? {}} cardHref={(s) => `${base}/${s.resultId}`} canRemark />
      )}
    </>
  );
}

export default function TeacherSectionResultPage({ params, searchParams }: { params: Promise<{ examClassId: string }>; searchParams: Promise<RawSearchParams> }) {
  return <Suspense fallback={<TableSkeleton />}><Content params={params} searchParams={searchParams} /></Suspense>;
}
