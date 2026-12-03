"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createPeriodAction } from "./actions";
import { PERIOD_KINDS } from "./schemas";
import type { listPeriods } from "./queries";

export function PeriodSection({ periods }: { periods: Awaited<ReturnType<typeof listPeriods>> }) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", kind: "lesson" as string, startTime: "", endTime: "", sortOrder: periods.length, isActive: true });

  function submit() {
    startTransition(async () => {
      const r = await createPeriodAction({ ...form, kind: form.kind as "lesson" | "break" });
      if (r.ok) { toast.success("Period created"); setOpen(false); }
      else toast.error(r.message);
    });
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-medium">Periods</h2>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button size="sm"><Plus className="size-4" /> Add period</Button>} />
          <DialogContent><DialogHeader><DialogTitle>New period</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label htmlFor="pname">Name</Label><Input id="pname" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></div>
              <div><Label>Kind</Label><Select value={form.kind} onValueChange={(v) => setForm((f) => ({ ...f, kind: v ?? "lesson" }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PERIOD_KINDS.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent></Select></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label htmlFor="start">Start</Label><Input id="start" type="time" value={form.startTime} onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))} /></div>
                <div><Label htmlFor="end">End</Label><Input id="end" type="time" value={form.endTime} onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))} /></div>
              </div>
              <Button onClick={submit} disabled={pending} className="w-full">Create</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <div className="flex flex-wrap gap-2">{periods.map((p) => <span key={p.id} className="text-sm bg-muted px-2 py-1 rounded">{p.name} ({p.startTime}–{p.endTime})</span>)}</div>
    </div>
  );
}
