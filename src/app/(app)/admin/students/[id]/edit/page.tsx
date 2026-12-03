import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { FormSkeleton } from "@/components/shared/skeletons";
import { EditStudentForm } from "@/features/students/edit-form";
import { toEditInitial } from "@/features/students/edit-initial";
import { getStudentForView } from "@/features/students/queries";
import { requireRole } from "@/lib/guards";

export const metadata: Metadata = { title: "Edit student" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("admin", "students.update");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const view = await getStudentForView(user, id);
  if (!view) notFound();
  const name = view.student.fullName ?? "Student";
  return (
    <>
      <PageHeader
        title={`Edit ${name}`}
        description="Changes are recorded in the audit log with before and after values."
        breadcrumbs={[
          { label: "People" },
          { label: "Students", href: "/admin/students" },
          { label: name, href: `/admin/students/${id}` },
          { label: "Edit" },
        ]}
      />
      <EditStudentForm initial={toEditInitial(id, view.student, view.family)} />
    </>
  );
}

export default function EditStudentPage({ params }: PageProps<"/admin/students/[id]/edit">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
