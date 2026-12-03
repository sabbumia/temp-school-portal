"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { createEventAction, updateEventAction } from "./actions2";
import { EVENT_TYPES, type CreateEventInput } from "./schemas";
import type { listSessions } from "@/features/academic/queries";

export function EventForm({ sessions, existing, onDone }: { sessions: Awaited<ReturnType<typeof listSessions>>; existing?: { id: string; sessionId: string; title: string; eventType: string; startDate: string; endDate: string; description: string | null; isSchoolClosed: boolean } | null; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState<CreateEventInput>(existing ? { sessionId: existing.sessionId, title: existing.title, eventType: existing.eventType as typeof EVENT_TYPES[number], startDate: existing.startDate, endDate: existing.endDate, description: existing.description ?? "", isSchoolClosed: existing.isSchoolClosed } : { sessionId: "", title: "", eventType: "holiday", startDate: "", endDate: "", description: "", isSchoolClosed: false });

  function submit() {
    startTransition(async () => {
      const r = existing ? await updateEventAction({ ...form, id: existing.id }) : await createEventAction(form);
      if (r.ok) { toast.success(existing ? "Updated" : "Created"); onDone(); }
      else toast.error(r.message);
    });
  }

  return (
    <div className="space-y-3">
      <div>
        <Label>Session</Label>
        <Select value={form.sessionId} onValueChange={(v) => setForm((f) => ({ ...f, sessionId: v ?? "" }))}>
          <SelectTrigger><SelectValue placeholder="Choose a session" /></SelectTrigger>
          <SelectContent>{sessions.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div><Label htmlFor="title">Title</Label><Input id="title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></div>
      <div>
        <Label>Type</Label>
        <Select value={form.eventType} onValueChange={(v) => setForm((f) => ({ ...f, eventType: (v ?? "holiday") as typeof EVENT_TYPES[number] }))}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{EVENT_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor="start">Start</Label><Input id="start" type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} /></div>
        <div><Label htmlFor="end">End</Label><Input id="end" type="date" value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} /></div>
      </div>
      <div><Label htmlFor="desc">Description</Label><Textarea id="desc" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={2} /></div>
      <div className="flex items-center gap-2">
        <Switch id="closed" checked={form.isSchoolClosed} onCheckedChange={(v) => setForm((f) => ({ ...f, isSchoolClosed: v }))} />
        <Label htmlFor="closed">School closed</Label>
      </div>
      <Button onClick={submit} disabled={pending} className="w-full">{pending && <Loader2 className="size-4 animate-spin" />} {existing ? "Save" : "Create"}</Button>
    </div>
  );
}
