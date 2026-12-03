"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { setupExamClassAction } from "./actions";
import type { listGradingScales } from "./queries";
import type { classOptions } from "@/features/academic/queries";

export function ExamClassSetupForm({ classes, scales, examinationId, onDone }: { classes: Awaited<ReturnType<typeof classOptions>>; scales: Awaited<ReturnType<typeof listGradingScales>>; examinationId: string; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({ classId: "", gradingScaleId: scales[0]?.id ?? "", overallPassPercent: "", requireApproval: false });

  function submit() {
    startTransition(async () => {
      const r = await setupExamClassAction({ examinationId, classId: form.classId, gradingScaleId: form.gradingScaleId, overallPassPercent: form.overallPassPercent || undefined, requireApproval: form.requireApproval });
      if (r.ok) { toast.success("Class added"); onDone(); }
      else toast.error(r.message);
    });
  }

  return (
    <div className="space-y-3">
      <div><Label>Class</Label><Select value={form.classId} onValueChange={(v) => setForm((f) => ({ ...f, classId: v ?? "" }))}><SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger><SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
      <div><Label>Grading scale</Label><Select value={form.gradingScaleId} onValueChange={(v) => setForm((f) => ({ ...f, gradingScaleId: v ?? "" }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{scales.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div>
      <Button onClick={submit} disabled={pending} className="w-full">{pending && <Loader2 className="size-4 animate-spin" />} Add class</Button>
    </div>
  );
}
