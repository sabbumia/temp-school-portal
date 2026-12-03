import type { Metadata } from "next";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { FormSkeleton } from "@/components/shared/skeletons";
import { db } from "@/db/client";
import { schoolProfile } from "@/db/schema";
import { FeatureSettings, type SettingItem } from "@/features/settings/feature-settings";
import { SchoolProfileForm } from "@/features/settings/school-profile-form";
import { requirePermission } from "@/lib/guards";
import { SETTING_DEFS, SETTING_KEYS, getAllSettings, type SettingKey } from "@/lib/settings";

export const metadata: Metadata = { title: "Settings" };

function kindOf(key: SettingKey): SettingItem["kind"] {
  const value = SETTING_DEFS[key].default as unknown;
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") return "number";
  if (Array.isArray(value)) return "weekdays";
  return "text";
}

async function Content() {
  await requirePermission("settings.manage");
  const [[profile], values] = await Promise.all([
    db.select().from(schoolProfile).where(eq(schoolProfile.id, 1)),
    getAllSettings(),
  ]);

  const items: SettingItem[] = SETTING_KEYS.map((key) => ({
    key,
    label: SETTING_DEFS[key].label,
    help: SETTING_DEFS[key].help,
    group: SETTING_DEFS[key].group,
    editable: SETTING_DEFS[key].editable,
    kind: kindOf(key),
    value: values[key] as SettingItem["value"],
  }));

  return (
    <>
      <PageHeader
        title="Settings"
        description="School profile, feature switches and rules. Every change is recorded in the audit log."
        breadcrumbs={[{ label: "Administration" }, { label: "Settings" }]}
      />
      <div className="space-y-6">
        <SectionCard title="School profile" description="Printed on report cards and receipts, and shown on the public website.">
          <SchoolProfileForm
            defaults={{
              name: profile?.name ?? "",
              nameBn: profile?.nameBn ?? "",
              address: profile?.address ?? "",
              phone: profile?.phone ?? "",
              email: profile?.email ?? "",
              website: profile?.website ?? "",
              eiin: profile?.eiin ?? "",
              establishedYear: profile?.establishedYear ? String(profile.establishedYear) : "",
              motto: profile?.motto ?? "",
            }}
          />
        </SectionCard>
        <div>
          <h2 className="mb-3 text-sm font-semibold">Features and rules</h2>
          <FeatureSettings items={items} />
        </div>
      </div>
    </>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Content />
    </Suspense>
  );
}
