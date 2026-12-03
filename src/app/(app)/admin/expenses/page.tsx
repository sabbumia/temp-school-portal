import type { Metadata } from "next";
import { Suspense } from "react";
import { desc, eq } from "drizzle-orm";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { ExpensesManager } from "@/features/expenses/expenses-manager";
import { db } from "@/db/client";
import { expenses, paymentMethods } from "@/db/schema";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Expenses" };

async function Content() {
  await requirePermission("expenses.manage");
  const [rows, methods] = await Promise.all([
    db.select({ id: expenses.id, expenseDate: expenses.expenseDate, category: expenses.category, description: expenses.description, amount: expenses.amount, paidTo: expenses.paidTo, status: expenses.status }).from(expenses).where(eq(expenses.status, "active")).orderBy(desc(expenses.expenseDate)),
    db.select({ id: paymentMethods.id, name: paymentMethods.name }).from(paymentMethods).where(eq(paymentMethods.isActive, true)),
  ]);
  return (
    <>
      <PageHeader title="Expenses" description="Record and track school expenses." breadcrumbs={[{ label: "Expenses" }]} />
      <ExpensesManager expenses={rows} methods={methods} />
    </>
  );
}

export default function ExpensesPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}
