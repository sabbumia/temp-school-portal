import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { FormSkeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { getPermissionTarget, getStoredRoleDefaults, getUserOverrides } from "@/features/permissions/queries";
import { OverridePanel, type OverrideRow } from "@/features/permissions/override-panel";
import { requirePermission } from "@/lib/guards";
import { ALWAYS_ON, PERMISSIONS, isGrantableTo } from "@/lib/permissions";

export const metadata: Metadata = { title: "User permissions" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("permissions.manage");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const target = await getPermissionTarget(id);
  if (!target) notFound();

  if (target.role === "admin") {
    return (
      <>
        <PageHeader
          title={target.name}
          description="Administrators hold every permission. It cannot be reduced."
          breadcrumbs={[{ label: "Permissions", href: "/admin/permissions" }, { label: target.name }]}
        />
      </>
    );
  }

  const role = target.role as "teacher" | "student";
  const [defaults, overrides] = await Promise.all([getStoredRoleDefaults(role), getUserOverrides(id)]);
  const byKey = new Map(overrides.map((o) => [o.key, o]));

  // Same order as the evaluator: deny, then grant, then role default.
  const rows: OverrideRow[] = PERMISSIONS.filter((p) => role === "teacher" || isGrantableTo("student", p.key) || byKey.has(p.key) || defaults.has(p.key)).map((p) => {
    const baseline = ALWAYS_ON.includes(p.key);
    const override = byKey.get(p.key);
    const grantable = isGrantableTo(role, p.key);
    let effective = false;
    let source: OverrideRow["source"] = "off";
    if (baseline) {
      effective = true;
      source = "baseline";
    } else if (override?.effect === "deny") {
      source = "deny";
    } else if (override?.effect === "grant" && grantable) {
      effective = true;
      source = "grant";
    } else if (defaults.has(p.key) && grantable) {
      effective = true;
      source = "default";
    }
    return {
      key: p.key,
      module: p.module,
      description: p.description,
      effective,
      source,
      grantable,
      baseline,
      override: override ? { effect: override.effect as "grant" | "deny", reason: override.reason } : null,
    };
  });

  return (
    <>
      <PageHeader
        title={target.name}
        description={`${role[0].toUpperCase()}${role.slice(1)} · ${target.username}. Every change needs a reason and is recorded in the audit log.`}
        breadcrumbs={[{ label: "Permissions", href: "/admin/permissions" }, { label: target.name }]}
        actions={<StatusBadge status={target.status} />}
      />
      <OverridePanel userId={target.id} rows={rows} />
    </>
  );
}

export default function UserPermissionsPage({ params }: PageProps<"/admin/permissions/[id]">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
