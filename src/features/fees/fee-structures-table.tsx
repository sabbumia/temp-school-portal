"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteFeeStructureAction } from "./actions";
import type { listFeeStructures } from "./queries";

export function FeeStructuresTable({ structures }: { structures: Awaited<ReturnType<typeof listFeeStructures>> }) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left"><tr><th className="px-3 py-2">Session</th><th className="px-3 py-2">Class</th><th className="px-3 py-2">Fee head</th><th className="px-3 py-2">Amount</th><th className="px-3 py-2"></th></tr></thead>
        <tbody>{structures.map((s) => (
          <tr key={s.id} className="border-t"><td className="px-3 py-2">{s.sessionName}</td><td className="px-3 py-2">{s.className}</td><td className="px-3 py-2">{s.feeHeadName}</td><td className="px-3 py-2">{s.amount}</td><td className="px-3 py-2"><Button variant="ghost" size="icon" onClick={() => { if (confirm("Delete?")) startTransition(async () => { const r = await deleteFeeStructureAction({ id: s.id }); if (r.ok) toast.success("Deleted"); else toast.error(r.message); }); }}><Trash2 className="size-4 text-destructive" /></Button></td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}
