import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { FormSkeleton } from "@/components/shared/skeletons";
import { CreateTeacherForm } from "@/features/teachers/create-form";
import { requireRole } from "@/lib/guards";

export const metadata: Metadata = { title: "Add teacher" };

async function Content() {
  await requireRole("admin", "teachers.create");
  return (
    <>
      <PageHeader
        title="Add teacher"
        description="The employee ID is generated automatically."
        breadcrumbs={[{ label: "People" }, { label: "Teachers", href: "/admin/teachers" }, { label: "Add" }]}
      />
      <CreateTeacherForm />
    </>
  );
}

export default function NewTeacherPage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Content />
    </Suspense>
  );
}
