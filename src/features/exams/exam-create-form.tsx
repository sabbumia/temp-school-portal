"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createExamAction } from "./actions";
import { EXAM_TYPES } from "./schemas";
import type { listSessions } from "@/features/academic/queries";

export function ExamCreateForm({ sessions, onDone }: { sessions: Awaited<ReturnType<typeof listSessions>>; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({ sessionId: "", name: "", examType: "class_test" as string, startDate: "", endDate: "", resultWeight: "100" });

  function submit() {
    startTransition(async () => {
      const r = await createExamAction({ ...form, examType: form.examType as typeof EXAM_TYPES[number], resultWeight: form.resultWeight });
      if (r.ok) { toast.success("Exam created"); onDone(); }
      else toast.error(r.message);
    });
  }

  return (
    <div className="space-y-3">
      <div><Label>Session</Label><Select value={form.sessionId} onValueChange={(v) => setForm((f) => ({ ...f, sessionId: v ?? "" }))}><SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger><SelectContent>{sessions.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div>
      <div><Label htmlFor="name">Name</Label><Input id="name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="First term exam" /></div>
      <div><Label>Type</Label><Select value={form.examType} onValueChange={(v) => setForm((f) => ({ ...f, examType: v ?? "class_test" }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{EXAM_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor="start">Start</Label><Input id="start" type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} /></div>
        <div><Label htmlFor="end">End</Label><Input id="end" type="date" value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} /></div>
      </div>
      <Button onClick={submit} disabled={pending} className="w-full">{pending && <Loader2 className="size-4 animate-spin" />} Create exam</Button>
    </div>
  );
}
