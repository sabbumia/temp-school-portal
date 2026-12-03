"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { createGradingScaleAction } from "./actions";
import type { listGradingScales } from "./queries";

type Scale = Awaited<ReturnType<typeof listGradingScales>>[number];

export function GradingScaleManager({ scales }: { scales: Scale[] }) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", isDefault: false, maxGradePoint: "5.00", grades: [{ gradeLabel: "A+", minPercent: "80", maxPercent: "100", gradePoint: "5.00", isFail: false, sortOrder: 0 }] });

  function addGrade() {
    setForm((f) => ({ ...f, grades: [...f.grades, { gradeLabel: "", minPercent: "", maxPercent: "", gradePoint: "", isFail: false, sortOrder: f.grades.length }] }));
  }

  function submit() {
    startTransition(async () => {
      const r = await createGradingScaleAction(form);
      if (r.ok) { toast.success("Grading scale created"); setOpen(false); }
      else toast.error(r.message);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-medium">Grading scales</h2>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button size="sm"><Plus className="size-4" /> New scale</Button>} />
          <DialogContent className="sm:max-w-lg">
            <DialogHeader><DialogTitle>New grading scale</DialogTitle></DialogHeader>
            <div className="space-y-3 max-h-[60vh] overflow-y-auto">
              <div><Label htmlFor="sname">Name</Label><Input id="sname" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></div>
              <div><Label htmlFor="sdesc">Description</Label><Input id="sdesc" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></div>
              <div><Label htmlFor="sgpa">Max GPA</Label><Input id="sgpa" value={form.maxGradePoint} onChange={(e) => setForm((f) => ({ ...f, maxGradePoint: e.target.value }))} /></div>
              <div className="flex items-center gap-2"><Switch id="sdef" checked={form.isDefault} onCheckedChange={(v) => setForm((f) => ({ ...f, isDefault: v }))} /><Label htmlFor="sdef">Default scale</Label></div>
              <div>
                <div className="flex items-center justify-between mb-1"><Label>Grade bands</Label><Button type="button" variant="outline" size="sm" onClick={addGrade}>+ Add</Button></div>
                {form.grades.map((g, i) => (
                  <div key={i} className="grid grid-cols-5 gap-1 mb-1">
                    <Input className="h-8" placeholder="Label" value={g.gradeLabel} onChange={(e) => { const copy = [...form.grades]; copy[i] = { ...copy[i], gradeLabel: e.target.value }; setForm((f) => ({ ...f, grades: copy })); }} />
                    <Input className="h-8" placeholder="Min%" value={g.minPercent} onChange={(e) => { const copy = [...form.grades]; copy[i] = { ...copy[i], minPercent: e.target.value }; setForm((f) => ({ ...f, grades: copy })); }} />
                    <Input className="h-8" placeholder="Max%" value={g.maxPercent} onChange={(e) => { const copy = [...form.grades]; copy[i] = { ...copy[i], maxPercent: e.target.value }; setForm((f) => ({ ...f, grades: copy })); }} />
                    <Input className="h-8" placeholder="GPA" value={g.gradePoint} onChange={(e) => { const copy = [...form.grades]; copy[i] = { ...copy[i], gradePoint: e.target.value }; setForm((f) => ({ ...f, grades: copy })); }} />
                    <div className="flex items-center gap-1"><Switch id={`fail-${i}`} checked={g.isFail} onCheckedChange={(v) => { const copy = [...form.grades]; copy[i] = { ...copy[i], isFail: v }; setForm((f) => ({ ...f, grades: copy })); }} /><Label htmlFor={`fail-${i}`} className="text-xs">Fail</Label></div>
                  </div>
                ))}
              </div>
              <Button onClick={submit} disabled={pending} className="w-full">Create scale</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <div className="flex flex-wrap gap-2">{scales.map((s) => <span key={s.id} className="text-sm bg-muted px-2 py-1 rounded">{s.name}{s.isDefault ? " (default)" : ""}</span>)}</div>
    </div>
  );
}
