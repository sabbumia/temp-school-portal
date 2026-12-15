import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Layers } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { BulkCards } from "@/features/results/bulk-cards";
import { PrintButton } from "@/features/results/print-button";
import { loadResultView } from "@/features/results/queries";
import { SectionCompare } from "@/features/results/section-compare";
import { SectionSheet } from "@/features/results/section-sheet";
import { SectionTabs } from "@/features/results/section-tabs";
import { SheetKpis } from "@/features/results/sheet-overview";
import { requireRole } from "@/lib/guards";
import type { RawSearchParams } from "@/lib/list-params";

export const metadata: Metadata = { title: "Class result" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const UUID = /^[0-9a-f-]{36}$/i;

async function Content({ params, searchParams }: { params: Promise<{ examClassId: string }>; searchParams: Promise<RawSearchParams> }) {
  await requireRole("admin", "exams.manage");
  const { examClassId } = await params;
  const raw = await searchParams;
  if (!UUID.test(examClassId)) notFound();

  const view = await loadResultView(examClassId, { role: "admin" });
  if (!view) notFound();

  const { set } = view;
  const base = `/admin/results/${examClassId}`;
  const wanted = first(raw.section);
  const section = set.sections.find((s) => s.id === wanted) ?? null; // null = whole class
  const students = section ? set.students.filter((s) => s.sectionId === section.id) : set.students;
  const cards = first(raw.view) === "cards";
  const query = (extra: string) => `${base}?${[section ? `section=${section.id}` : "", extra].filter(Boolean).join("&")}`;
  const title = `${set.exam.name} · ${set.classInfo.name}${section ? ` ${section.name}` : ""}`;

  return (
    <>
      <PageHeader
        title={title}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            Session {set.session.name} · {students.length} students · {set.scaleName} <StatusBadge status={set.status} />
          </span>
        }
        breadcrumbs={[{ label: "Results", href: "/admin/results" }, { label: `${set.classInfo.name}${section ? ` ${section.name}` : ""}` }]}
        actions={
          <>
            {cards ? (
              <Button variant="outline" nativeButton={false} render={<Link href={query("")} />}>Back to sheet</Button>
            ) : (
              <Button variant="outline" nativeButton={false} render={<Link href={query("view=cards")} />}><Layers className="size-4" aria-hidden /> All report cards</Button>
            )}
            <PrintButton label={cards ? "Print / Save PDF" : "Print sheet"} />
          </>
        }
      />
      <SectionTabs basePath={base} sections={set.sections} sizes={view.sectionSizes} active={section?.id ?? null} allLabel={`All sections (${view.classSize})`} />
      {cards ? (
        <BulkCards view={view} sectionId={section?.id} />
      ) : section ? (
        <SectionSheet set={set} students={students} stats={view.sectionStats[section.id] ?? {}} cardHref={(s) => `/admin/results/${examClassId}/${s.resultId}`} canRemark />
      ) : (
        <div className="space-y-4">
          <SheetKpis students={set.students} />
          <SectionCompare set={set} />
          <SectionSheet set={set} students={set.students} stats={view.classStats} cardHref={(s) => `/admin/results/${examClassId}/${s.resultId}`} canRemark />
        </div>
      )}
    </>
  );
}

export default function AdminClassResultPage({ params, searchParams }: { params: Promise<{ examClassId: string }>; searchParams: Promise<RawSearchParams> }) {
  return <Suspense fallback={<TableSkeleton />}><Content params={params} searchParams={searchParams} /></Suspense>;
}
