"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createEntryAction, deleteEntryAction } from "./actions";
import { DAYS } from "./schemas";
import { PeriodSection } from "./period-section";
import type { listPeriods, listEntries } from "./queries";
import type { listSessions, sectionOptions } from "@/features/academic/queries";
import type { subjectOptions, teacherOptions } from "@/features/academic/queries2";

type Entry = Awaited<ReturnType<typeof listEntries>>[number];

export function TimetableManager({ periods, entries, sessions, sections, subjects, teachers }: { periods: Awaited<ReturnType<typeof listPeriods>>; entries: Entry[]; sessions: Awaited<ReturnType<typeof listSessions>>; sections: Awaited<ReturnType<typeof sectionOptions>>; subjects: Awaited<ReturnType<typeof subjectOptions>>; teachers: Awaited<ReturnType<typeof teacherOptions>> }) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ sessionId: "", sectionId: "", dayOfWeek: 1, periodId: "", subjectId: "", teacherId: "", room: "" });

  function submit() {
    startTransition(async () => {
      const r = await createEntryAction(form);
      if (r.ok) { toast.success("Entry added"); setOpen(false); }
      else toast.error(r.message);
    });
  }

  return (
    <div className="space-y-6">
      <PeriodSection periods={periods} />
      <div>
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-medium">Entries</h2>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button size="sm"><Plus className="size-4" /> Add entry</Button>} />
            <DialogContent><DialogHeader><DialogTitle>New entry</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>Session</Label><Select value={form.sessionId} onValueChange={(v) => setForm((f) => ({ ...f, sessionId: v ?? "" }))}><SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger><SelectContent>{sessions.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div>
                <div><Label>Section</Label><Select value={form.sectionId} onValueChange={(v) => setForm((f) => ({ ...f, sectionId: v ?? "" }))}><SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger><SelectContent>{sections.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}</SelectContent></Select></div>
                <div><Label>Day</Label><Select value={String(form.dayOfWeek)} onValueChange={(v) => setForm((f) => ({ ...f, dayOfWeek: Number(v) }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{DAYS.map((d) => <SelectItem key={d.value} value={String(d.value)}>{d.label}</SelectItem>)}</SelectContent></Select></div>
                <div><Label>Period</Label><Select value={form.periodId} onValueChange={(v) => setForm((f) => ({ ...f, periodId: v ?? "" }))}><SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger><SelectContent>{periods.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>
                <div><Label>Subject</Label><Select value={form.subjectId} onValueChange={(v) => setForm((f) => ({ ...f, subjectId: v ?? "" }))}><SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger><SelectContent>{subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div>
                <div><Label>Teacher</Label><Select value={form.teacherId} onValueChange={(v) => setForm((f) => ({ ...f, teacherId: v ?? "" }))}><SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger><SelectContent>{teachers.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent></Select></div>
                <Button onClick={submit} disabled={pending} className="w-full">Add</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left"><tr><th className="px-3 py-2">Day</th><th className="px-3 py-2">Period</th><th className="px-3 py-2">Section</th><th className="px-3 py-2">Subject</th><th className="px-3 py-2">Teacher</th><th className="px-3 py-2"></th></tr></thead>
            <tbody>{entries.map((e) => (
              <tr key={e.id} className="border-t"><td className="px-3 py-2">{DAYS.find((d) => d.value === e.dayOfWeek)?.label}</td><td className="px-3 py-2">{e.periodName}</td><td className="px-3 py-2">{e.className} {e.sectionName}</td><td className="px-3 py-2">{e.subjectName}</td><td className="px-3 py-2">{e.teacherName}</td><td className="px-3 py-2"><Button variant="ghost" size="icon" onClick={() => { if (confirm("Delete?")) startTransition(async () => { const r = await deleteEntryAction({ id: e.id }); if (r.ok) toast.success("Deleted"); else toast.error(r.message); }); }}><Trash2 className="size-4 text-destructive" /></Button></td></tr>
            ))}</tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
