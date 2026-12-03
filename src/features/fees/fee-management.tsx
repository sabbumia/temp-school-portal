"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createFeeStructureAction, generateDuesAction } from "./actions";
import { FeeHeadsSection } from "./fee-heads-section";
import { FeeStructuresTable } from "./fee-structures-table";
import type { listFeeHeads, listFeeStructures, paymentMethodsList } from "./queries";
import type { listSessions, classOptions } from "@/features/academic/queries";

export function FeeManagement({ heads, structures, sessions, classes, methods }: { heads: Awaited<ReturnType<typeof listFeeHeads>>; structures: Awaited<ReturnType<typeof listFeeStructures>>; sessions: Awaited<ReturnType<typeof listSessions>>; classes: Awaited<ReturnType<typeof classOptions>>; methods: Awaited<ReturnType<typeof paymentMethodsList>> }) {
  const [pending, startTransition] = useTransition();
  const [structOpen, setStructOpen] = useState(false);
  const [duesOpen, setDuesOpen] = useState(false);
  const [structForm, setStructForm] = useState({ sessionId: "", classId: "", feeHeadId: "", amount: "", dueDay: "" });
  const [duesForm, setDuesForm] = useState({ sessionId: "", classId: "", periodMonth: "" });

  function createStructure() {
    startTransition(async () => {
      const r = await createFeeStructureAction({ ...structForm, dueDay: structForm.dueDay ? Number(structForm.dueDay) : null });
      if (r.ok) { toast.success("Fee structure added"); setStructOpen(false); }
      else toast.error(r.message);
    });
  }

  function generateDues() {
    startTransition(async () => {
      const r = await generateDuesAction({ sessionId: duesForm.sessionId, classId: duesForm.classId || undefined, periodMonth: duesForm.periodMonth || undefined });
      if (r.ok) toast.success(`Generated ${r.data.count} fee records`);
      else toast.error(r.message);
    });
  }

  return (
    <div className="space-y-6">
      <FeeHeadsSection heads={heads} />
      <div>
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-medium">Fee structures</h2>
          <Dialog open={structOpen} onOpenChange={setStructOpen}>
            <DialogTrigger render={<Button size="sm"><Plus className="size-4" /> Add structure</Button>} />
            <DialogContent><DialogHeader><DialogTitle>New fee structure</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>Session</Label><Select value={structForm.sessionId} onValueChange={(v) => setStructForm((f) => ({ ...f, sessionId: v ?? "" }))}><SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger><SelectContent>{sessions.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div>
                <div><Label>Class</Label><Select value={structForm.classId} onValueChange={(v) => setStructForm((f) => ({ ...f, classId: v ?? "" }))}><SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger><SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
                <div><Label>Fee head</Label><Select value={structForm.feeHeadId} onValueChange={(v) => setStructForm((f) => ({ ...f, feeHeadId: v ?? "" }))}><SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger><SelectContent>{heads.map((h) => <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>)}</SelectContent></Select></div>
                <div><Label htmlFor="amount">Amount</Label><Input id="amount" value={structForm.amount} onChange={(e) => setStructForm((f) => ({ ...f, amount: e.target.value }))} /></div>
                <Button onClick={createStructure} disabled={pending} className="w-full">Add</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
        <FeeStructuresTable structures={structures} />
      </div>
      <div>
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-medium">Generate dues</h2>
          <Dialog open={duesOpen} onOpenChange={setDuesOpen}>
            <DialogTrigger render={<Button size="sm">Generate dues</Button>} />
            <DialogContent><DialogHeader><DialogTitle>Generate dues</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>Session</Label><Select value={duesForm.sessionId} onValueChange={(v) => setDuesForm((f) => ({ ...f, sessionId: v ?? "" }))}><SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger><SelectContent>{sessions.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div>
                <div><Label>Class (optional)</Label><Select value={duesForm.classId} onValueChange={(v) => setDuesForm((f) => ({ ...f, classId: v ?? "" }))}><SelectTrigger><SelectValue placeholder="All classes" /></SelectTrigger><SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
                <Button onClick={generateDues} disabled={pending} className="w-full">Generate</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  );
}
