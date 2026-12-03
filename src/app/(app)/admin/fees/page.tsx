import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { FeeManagement } from "@/features/fees/fee-management";
import { listFeeHeads, listFeeStructures, paymentMethodsList } from "@/features/fees/queries";
import { listSessions, classOptions } from "@/features/academic/queries";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Fees" };

async function Content() {
  await requirePermission("fees.structure.manage");
  const [heads, structures, sessions, classes, methods] = await Promise.all([listFeeHeads(), listFeeStructures(), listSessions(), classOptions(), paymentMethodsList()]);
  return (
    <>
      <PageHeader title="Fees" description="Fee heads, structures, dues generation and payment collection." breadcrumbs={[{ label: "Fees" }]} />
      <FeeManagement heads={heads} structures={structures} sessions={sessions} classes={classes} methods={methods} />
    </>
  );
}

export default function FeesPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
