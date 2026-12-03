"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createFeeHeadAction } from "./actions";
import { FEE_FREQUENCIES } from "./schemas";
import type { listFeeHeads } from "./queries";

export function FeeHeadsSection({ heads }: { heads: Awaited<ReturnType<typeof listFeeHeads>> }) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", code: "", frequency: "monthly" as string, isActive: true, sortOrder: 0 });

  function submit() {
    startTransition(async () => {
      const r = await createFeeHeadAction({ ...form, frequency: form.frequency as typeof FEE_FREQUENCIES[number] });
      if (r.ok) { toast.success("Fee head created"); setOpen(false); }
      else toast.error(r.message);
    });
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-medium">Fee heads</h2>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button size="sm"><Plus className="size-4" /> Add head</Button>} />
          <DialogContent><DialogHeader><DialogTitle>New fee head</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label htmlFor="hname">Name</Label><Input id="hname" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></div>
              <div><Label htmlFor="hcode">Code</Label><Input id="hcode" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} /></div>
              <div><Label>Frequency</Label><Select value={form.frequency} onValueChange={(v) => setForm((f) => ({ ...f, frequency: v ?? "monthly" }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{FEE_FREQUENCIES.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent></Select></div>
              <Button onClick={submit} disabled={pending} className="w-full">Create</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <div className="flex flex-wrap gap-2">{heads.map((h) => <Badge key={h.id} variant="outline">{h.name} ({h.code})</Badge>)}</div>
    </div>
  );
}
