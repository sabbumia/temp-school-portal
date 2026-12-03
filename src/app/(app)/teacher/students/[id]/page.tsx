import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { PersonPhoto } from "@/components/shared/person-photo";
import { FormSkeleton } from "@/components/shared/skeletons";
import { ContactDialog } from "@/features/students/contact-dialog";
import { ProfileView } from "@/features/students/profile-view";
import { getStudentForView } from "@/features/students/queries";
import { BLOOD_GROUPS } from "@/features/students/schemas";
import { can } from "@/lib/authorize";
import { requireRole } from "@/lib/guards";

export const metadata: Metadata = { title: "Student" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("teacher", "students.view");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  // Scoped inside the query: a student outside this teacher's sections is a 404.
  const view = await getStudentForView(user, id);
  if (!view) notFound();
  const name = view.student.fullName ?? "Student";
  const canEditContact = await can(user, "students.update");
  const blood = BLOOD_GROUPS.find((b) => b === view.student.bloodGroup) ?? "";

  return (
    <>
      <PageHeader
        title={name}
        description={view.student.studentCode}
        breadcrumbs={[{ label: "Students", href: "/teacher/students" }, { label: name }]}
        actions={
          canEditContact && (
            <ContactDialog
              initial={{
                id,
                phone: view.student.phone ?? "",
                presentAddress: view.student.presentAddress ?? "",
                permanentAddress: view.student.permanentAddress ?? "",
                bloodGroup: blood,
              }}
            />
          )
        }
      />
      <div className="mb-4 flex items-center gap-4 rounded-xl border bg-card p-4">
        <PersonPhoto name={name} fileId={view.student.photoFileId} large />
      </div>
      <ProfileView view={view} />
    </>
  );
}

export default function TeacherStudentPage({ params }: PageProps<"/teacher/students/[id]">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
