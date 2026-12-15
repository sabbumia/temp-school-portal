import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { FormSkeleton } from "@/components/shared/skeletons";
import { MarksGrid } from "@/features/exams/marks-grid";
import Link from "next/link";
import { listMarksEntryExamClasses, marksGridData } from "@/features/exams/queries";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Enter marks" };

async function Content({ searchParams }: { searchParams: Promise<{ examClass?: string }> }) {
  const user = await requirePermission("marks.enter");
  const { examClass } = await searchParams;
  const data = examClass ? await marksGridData(examClass, user) : null;
  const open = examClass ? [] : await listMarksEntryExamClasses(user);
  return (
    <>
      <PageHeader title="Enter marks" description="Select an exam class to enter marks." breadcrumbs={[{ label: "Marks" }]} />
      {!examClass && (
        open.length === 0 ? (
          <p className="text-sm text-muted-foreground">No exams are currently open for marks entry for your classes. An admin must set the exam class status to &quot;marks_entry&quot;.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {open.map((ec) => (
              <Link key={ec.id} href={`/teacher/marks?examClass=${ec.id}`} className="rounded-lg border p-4 transition-colors hover:bg-muted/50">
                <div className="font-medium">{ec.examName}</div>
                <div className="text-sm text-muted-foreground">{ec.className}</div>
              </Link>
            ))}
          </div>
        )
      )}
      {examClass && <MarksGrid data={data} />}
    </>
  );
}

export default function MarksPage({ searchParams }: { searchParams: Promise<{ examClass?: string }> }) {
  return <Suspense fallback={<FormSkeleton />}><Content searchParams={searchParams} /></Suspense>;
}
