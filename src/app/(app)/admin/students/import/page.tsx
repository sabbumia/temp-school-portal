import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { FormSkeleton } from "@/components/shared/skeletons";
import { ImportPanel } from "@/features/students/import-panel";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Import students" };

async function Content() {
  await requirePermission("students.create");
  return (
    <>
      <PageHeader
        title="Import students"
        description="Add many students from a CSV file. Check the file first: nothing is saved until you confirm."
        breadcrumbs={[{ label: "People" }, { label: "Students", href: "/admin/students" }, { label: "Import" }]}
      />
      <ImportPanel />
    </>
  );
}

export default function ImportStudentsPage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Content />
    </Suspense>
  );
}
