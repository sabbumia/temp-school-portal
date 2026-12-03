import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { DocumentList } from "@/features/documents/document-list";
import { listDocuments } from "@/features/documents/queries";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Documents" };

async function Content() {
  await requirePermission("documents.view");
  const docs = await listDocuments();
  return (
    <>
      <PageHeader title="Documents" description="Student and teacher documents: birth certificates, transfer certificates, ID proofs." breadcrumbs={[{ label: "Documents" }]} />
      <DocumentList documents={docs} />
    </>
  );
}

export default function DocumentsPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
