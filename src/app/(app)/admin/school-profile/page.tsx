import type { Metadata } from "next";
import { Suspense } from "react";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { PageHeader } from "@/components/shared/page-header";
import { FormSkeleton } from "@/components/shared/skeletons";
import { SchoolProfileForm } from "@/features/school/school-profile-form";
import { db } from "@/db/client";
import { schoolProfile } from "@/db/schema";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "School profile" };

async function Content() {
  await requirePermission("settings.manage");
  const [profile] = await db.select().from(schoolProfile).where(eq(schoolProfile.id, 1));
  return (
    <>
      <PageHeader title="School profile" description="School name, address, logo and contact details." breadcrumbs={[{ label: "Settings" }, { label: "School profile" }]} />
      <SchoolProfileForm profile={profile ?? null} />
    </>
  );
}

export default function SchoolProfilePage() {
  return <Suspense fallback={<FormSkeleton />}><Content /></Suspense>;
}
