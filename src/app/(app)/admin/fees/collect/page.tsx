import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { FormSkeleton } from "@/components/shared/skeletons";
import { PaymentCollector } from "@/features/fees/payment-collector";
import { paymentMethodsList } from "@/features/fees/queries";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Collect payment" };

async function Content() {
  await requirePermission("fees.collect");
  const methods = await paymentMethodsList();
  return (
    <>
      <PageHeader title="Collect payment" description="Search for a student and collect fee payments." breadcrumbs={[{ label: "Fees", href: "/admin/fees" }, { label: "Collect" }]} />
      <PaymentCollector methods={methods} />
    </>
  );
}

export default function CollectPaymentPage() {
  return <Suspense fallback={<FormSkeleton />}><Content /></Suspense>;
}
