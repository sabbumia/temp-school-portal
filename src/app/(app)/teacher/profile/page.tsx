import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { PersonPhoto } from "@/components/shared/person-photo";
import { FormSkeleton } from "@/components/shared/skeletons";
import { db } from "@/db/client";
import { teacherIdFor } from "@/features/files/access";
import { TeacherProfileView } from "@/features/teachers/profile-view";
import { getTeacherForView } from "@/features/teachers/queries";
import { requireRole } from "@/lib/guards";

export const metadata: Metadata = { title: "My profile" };

async function Content() {
  const user = await requireRole("teacher", "teachers.view");
  // The id comes from the signed-in login, never from the URL.
  const id = await teacherIdFor(db, user.id);
  if (!id) notFound();
  const view = await getTeacherForView(user, id);
  if (!view) notFound();
  const name = view.teacher.fullName ?? user.name;
  return (
    <>
      <PageHeader
        title="My profile"
        description="To correct anything here, ask the school office."
        breadcrumbs={[{ label: "Profile" }]}
      />
      <div className="mb-4 flex items-center gap-4 rounded-xl border bg-card p-4">
        <PersonPhoto name={name} fileId={view.teacher.photoFileId} large />
        <div>
          <p className="text-lg font-semibold">{name}</p>
          <p className="text-sm text-muted-foreground">{view.teacher.employeeId}</p>
        </div>
      </div>
      <TeacherProfileView view={view} />
    </>
  );
}

export default function TeacherProfilePage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Content />
    </Suspense>
  );
}
