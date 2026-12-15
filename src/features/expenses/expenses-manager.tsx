"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createExpenseAction } from "./actions";

type Expense = { id: string; expenseDate: string; category: string; description: string; amount: string; paidTo: string | null; status: string };
type Method = { id: string; name: string };

export function ExpensesManager({ expenses, methods }: { expenses: Expense[]; methods: Method[] }) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ expenseDate: new Date().toLocaleDateString("en-CA"), category: "general", description: "", amount: "", methodId: methods[0]?.id ?? "", paidTo: "" });

  function submit() {
    startTransition(async () => {
      const r = await createExpenseAction(form);
      if (r.ok) { toast.success("Expense recorded"); setOpen(false); }
      else toast.error(r.message);
    });
  }

  return (
    <div className="space-y-4">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button><Plus className="size-4" /> Record expense</Button>} />
        <DialogContent><DialogHeader><DialogTitle>Record expense</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label htmlFor="date">Date</Label><Input id="date" type="date" value={form.expenseDate} onChange={(e) => setForm((f) => ({ ...f, expenseDate: e.target.value }))} /></div>
            <div><Label htmlFor="cat">Category</Label><Input id="cat" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} /></div>
            <div><Label htmlFor="desc">Description</Label><Input id="desc" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></div>
            <div><Label htmlFor="amount">Amount</Label><Input id="amount" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} /></div>
            <div><Label>Method</Label><Select value={form.methodId} onValueChange={(v) => setForm((f) => ({ ...f, methodId: v ?? "" }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{methods.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}</SelectContent></Select></div>
            <div><Label htmlFor="paidTo">Paid to</Label><Input id="paidTo" value={form.paidTo} onChange={(e) => setForm((f) => ({ ...f, paidTo: e.target.value }))} /></div>
            <Button onClick={submit} disabled={pending} className="w-full">Record</Button>
          </div>
        </DialogContent>
      </Dialog>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm"><thead className="bg-muted/50 text-left"><tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Category</th><th className="px-3 py-2">Description</th><th className="px-3 py-2">Amount</th><th className="px-3 py-2">Paid to</th></tr></thead>
          <tbody>{expenses.map((e) => (
            <tr key={e.id} className="border-t"><td className="px-3 py-2">{e.expenseDate}</td><td className="px-3 py-2">{e.category}</td><td className="px-3 py-2">{e.description}</td><td className="px-3 py-2">{e.amount}</td><td className="px-3 py-2">{e.paidTo ?? "-"}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
