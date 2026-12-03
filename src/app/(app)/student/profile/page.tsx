import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { PersonPhoto } from "@/components/shared/person-photo";
import { FormSkeleton } from "@/components/shared/skeletons";
import { studentIdForUser } from "@/features/students/own";
import { ProfileView } from "@/features/students/profile-view";
import { getStudentForView } from "@/features/students/queries";
import { requireRole } from "@/lib/guards";

export const metadata: Metadata = { title: "My profile" };

async function Content() {
  const user = await requireRole("student", "students.view");
  // The id comes from the signed-in login, never from the URL.
  const id = await studentIdForUser(user.id);
  if (!id) notFound();
  const view = await getStudentForView(user, id);
  if (!view) notFound();
  const name = view.student.fullName ?? user.name;
  return (
    <>
      <PageHeader
        title="My profile"
        description="To correct anything here, ask the school office."
        breadcrumbs={[{ label: "Profile" }]}
      />
      <div className="mb-4 flex items-center gap-4 rounded-xl border bg-card p-4">
        <PersonPhoto name={name} fileId={view.student.photoFileId} large />
        <div>
          <p className="text-lg font-semibold">{name}</p>
          <p className="text-sm text-muted-foreground">{view.student.studentCode}</p>
        </div>
      </div>
      <ProfileView view={view} />
    </>
  );
}

export default function StudentProfilePage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Content />
    </Suspense>
  );
}
