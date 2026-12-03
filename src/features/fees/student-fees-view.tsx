"use client";

import { Badge } from "@/components/ui/badge";
import type { studentDueList, listPayments } from "./queries";

type DueItem = Awaited<ReturnType<typeof studentDueList>>[number];
type Payment = Awaited<ReturnType<typeof listPayments>>[number];

export function StudentFeesView({ dues, payments }: { dues: DueItem[]; payments: Payment[] }) {
  const totalDue = dues.reduce((sum, d) => sum + (Number(d.netAmount ?? "0") - Number(d.paidAmount)), 0);

  return (
    <div className="space-y-6">
      <div className="rounded-lg border p-4"><p className="text-sm text-muted-foreground">Total outstanding</p><p className="text-2xl font-bold">{totalDue.toFixed(2)}</p></div>
      {dues.length > 0 && (
        <div>
          <h2 className="font-medium mb-2">Outstanding fees</h2>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm"><thead className="bg-muted/50 text-left"><tr><th className="px-3 py-2">Fee</th><th className="px-3 py-2">Amount</th><th className="px-3 py-2">Paid</th><th className="px-3 py-2">Due date</th><th className="px-3 py-2">Status</th></tr></thead>
              <tbody>{dues.map((d) => (
                <tr key={d.id} className="border-t"><td className="px-3 py-2">{d.feeHeadName}</td><td className="px-3 py-2">{d.netAmount ?? "0"}</td><td className="px-3 py-2">{d.paidAmount}</td><td className="px-3 py-2">{d.dueDate ?? "-"}</td><td className="px-3 py-2"><Badge variant={d.status === "unpaid" ? "destructive" : "secondary"}>{d.status}</Badge></td></tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      )}
      {payments.length > 0 && (
        <div>
          <h2 className="font-medium mb-2">Payment history</h2>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm"><thead className="bg-muted/50 text-left"><tr><th className="px-3 py-2">Receipt</th><th className="px-3 py-2">Date</th><th className="px-3 py-2">Amount</th><th className="px-3 py-2">Method</th></tr></thead>
              <tbody>{payments.map((p) => (
                <tr key={p.id} className="border-t"><td className="px-3 py-2 font-mono text-xs">{p.receiptNo}</td><td className="px-3 py-2">{p.paymentDate}</td><td className="px-3 py-2">{p.amount}</td><td className="px-3 py-2">{p.methodName}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
