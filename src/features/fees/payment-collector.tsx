"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { collectPaymentAction } from "./actions2";
import { studentDueListQuery } from "./query-actions";
import { StudentSearch } from "./student-search";
import type { paymentMethodsList } from "./queries";

type Method = Awaited<ReturnType<typeof paymentMethodsList>>[number];
type Student = { id: string; fullName: string; studentCode: string; className: string; sectionName: string };
type DueItem = { id: string; feeHeadName: string; netAmount: string | null; paidAmount: string; status: string };

export function PaymentCollector({ methods }: { methods: Method[] }) {
  const [pending, startTransition] = useTransition();
  const [student, setStudent] = useState<Student | null>(null);
  const [dues, setDues] = useState<DueItem[]>([]);
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ paymentDate: new Date().toLocaleDateString("en-CA"), amount: "", methodId: methods[0]?.id ?? "", referenceNo: "", payerName: "", notes: "" });
  const [receipt, setReceipt] = useState<string | null>(null);

  function selectStudent(s: Student) {
    setStudent(s); setReceipt(null);
    startTransition(async () => {
      try {
        const d = await studentDueListQuery({ studentId: s.id }); setDues(d);
        const a: Record<string, string> = {}; for (const item of d) a[item.id] = "0"; setAllocations(a);
      } catch {
        toast.error("Could not load this student's dues.");
      }
    });
  }

  function setAlloc(id: string, value: string) {
    const a = { ...allocations, [id]: value }; setAllocations(a);
    setForm((f) => ({ ...f, amount: Object.values(a).reduce((sum, v) => sum + (Number(v) || 0), 0).toFixed(2) }));
  }

  function collect() {
    startTransition(async () => {
      const allocList = Object.entries(allocations).filter(([, v]) => Number(v) > 0).map(([studentFeeId, amount]) => ({ studentFeeId, amount }));
      if (allocList.length === 0) { toast.error("Allocate the payment to at least one fee item."); return; }
      const r = await collectPaymentAction({ studentId: student!.id, paymentDate: form.paymentDate, amount: form.amount, methodId: form.methodId, referenceNo: form.referenceNo || undefined, payerName: form.payerName || undefined, notes: form.notes || undefined, allocations: allocList });
      if (r.ok) {
        setReceipt(r.data.receiptNo);
        toast.success(`Payment: ${r.data.receiptNo}`);
        try {
          setDues(await studentDueListQuery({ studentId: student!.id }));
        } catch {
          setDues([]);
        }
      }
      else toast.error(r.message);
    });
  }

  return (
    <div className="max-w-2xl space-y-4">
      {!student && <StudentSearch onSelect={selectStudent} />}
      {student && (
        <>
          <div className="rounded-lg border p-3 bg-muted/30"><p className="font-medium">{student.fullName}</p><p className="text-xs text-muted-foreground">{student.studentCode} · {student.className} {student.sectionName}</p></div>
          {receipt && <Alert><AlertDescription>Receipt: <span className="font-mono font-bold">{receipt}</span></AlertDescription></Alert>}
          {dues.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium">Outstanding fees</h3>
              {dues.map((d) => {
                const remaining = Number(d.netAmount ?? "0") - Number(d.paidAmount);
                return (
                  <div key={d.id} className="flex items-center gap-3 rounded-lg border p-2">
                    <div className="flex-1 min-w-0"><p className="text-sm font-medium truncate">{d.feeHeadName}</p><p className="text-xs text-muted-foreground">Due: {d.netAmount} · Remaining: {remaining.toFixed(2)}</p></div>
                    <Input className="w-24 h-8" type="number" min="0" max={remaining} step="0.01" value={allocations[d.id] ?? "0"} onChange={(e) => setAlloc(d.id, e.target.value)} />
                  </div>
                );
              })}
            </div>
          )}
          {dues.length === 0 && !receipt && <p className="text-sm text-muted-foreground">No outstanding fees.</p>}
          {dues.length > 0 && (
            <div className="space-y-3 rounded-lg border p-4">
              <div className="grid grid-cols-2 gap-3">
                <div><Label htmlFor="date">Date</Label><Input id="date" type="date" value={form.paymentDate} onChange={(e) => setForm((f) => ({ ...f, paymentDate: e.target.value }))} /></div>
                <div><Label htmlFor="amount">Amount</Label><Input id="amount" value={form.amount} readOnly className="font-mono" /></div>
              </div>
              <div><Label>Method</Label><Select value={form.methodId} onValueChange={(v) => setForm((f) => ({ ...f, methodId: v ?? "" }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{methods.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}</SelectContent></Select></div>
              <div><Label htmlFor="ref">Reference (optional)</Label><Input id="ref" value={form.referenceNo} onChange={(e) => setForm((f) => ({ ...f, referenceNo: e.target.value }))} /></div>
              <Button onClick={collect} disabled={pending || Number(form.amount) <= 0} className="w-full">{pending && <Loader2 className="size-4 animate-spin" />} Collect payment</Button>
            </div>
          )}
          <Button variant="outline" onClick={() => { setStudent(null); setDues([]); setReceipt(null); }}>Search another</Button>
        </>
      )}
    </div>
  );
}
