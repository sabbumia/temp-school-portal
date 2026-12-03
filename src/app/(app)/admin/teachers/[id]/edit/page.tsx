import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { FormSkeleton } from "@/components/shared/skeletons";
import { EditTeacherForm } from "@/features/teachers/edit-form";
import { toTeacherEditInitial } from "@/features/teachers/edit-initial";
import { getTeacherForView } from "@/features/teachers/queries";
import { requireRole } from "@/lib/guards";

export const metadata: Metadata = { title: "Edit teacher" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("admin", "teachers.update");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const view = await getTeacherForView(user, id);
  if (!view || view.archived) notFound();
  const name = view.teacher.fullName ?? "Teacher";
  return (
    <>
      <PageHeader
        title={`Edit ${name}`}
        description="Changes are recorded in the audit log."
        breadcrumbs={[
          { label: "People" },
          { label: "Teachers", href: "/admin/teachers" },
          { label: name, href: `/admin/teachers/${id}` },
          { label: "Edit" },
        ]}
      />
      <EditTeacherForm initial={toTeacherEditInitial(id, view.teacher)} />
    </>
  );
}

export default function EditTeacherPage({ params }: PageProps<"/admin/teachers/[id]/edit">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
