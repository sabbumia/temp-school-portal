"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { createNoticeAction } from "./actions";
import { NOTICE_TYPES, AUDIENCES } from "./schemas";
import type { classOptions, sectionOptions } from "@/features/academic/queries";

export function NoticeForm({ classes, sections, onDone }: { classes: Awaited<ReturnType<typeof classOptions>>; sections: Awaited<ReturnType<typeof sectionOptions>>; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({ title: "", body: "", noticeType: "general" as string, isPinned: false, publishAt: "", expiresAt: "", targets: [{ audience: "student" as string, classId: "", sectionId: "" }] });

  function addTarget() { setForm((f) => ({ ...f, targets: [...f.targets, { audience: "student", classId: "", sectionId: "" }] })); }

  function submit() {
    startTransition(async () => {
      const r = await createNoticeAction({ ...form, noticeType: form.noticeType as typeof NOTICE_TYPES[number], targets: form.targets.map((t) => ({ audience: t.audience as typeof AUDIENCES[number], classId: t.classId || undefined, sectionId: t.sectionId || undefined })) });
      if (r.ok) { toast.success("Notice created"); onDone(); }
      else toast.error(r.message);
    });
  }

  return (
    <div className="space-y-3 max-h-[70vh] overflow-y-auto">
      <div><Label htmlFor="title">Title</Label><Input id="title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></div>
      <div><Label>Type</Label><Select value={form.noticeType} onValueChange={(v) => setForm((f) => ({ ...f, noticeType: v ?? "general" }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{NOTICE_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select></div>
      <div><Label htmlFor="body">Body</Label><Textarea id="body" value={form.body} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} rows={5} /></div>
      <div className="flex items-center gap-2"><Switch id="pinned" checked={form.isPinned} onCheckedChange={(v) => setForm((f) => ({ ...f, isPinned: v }))} /><Label htmlFor="pinned">Pinned</Label></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor="pub">Publish at</Label><Input id="pub" type="datetime-local" value={form.publishAt} onChange={(e) => setForm((f) => ({ ...f, publishAt: e.target.value }))} /></div>
        <div><Label htmlFor="exp">Expires at</Label><Input id="exp" type="datetime-local" value={form.expiresAt} onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))} /></div>
      </div>
      <div>
        <div className="flex items-center justify-between mb-1"><Label>Audience</Label><Button type="button" variant="outline" size="sm" onClick={addTarget}>+ Add</Button></div>
        {form.targets.map((t, i) => (
          <div key={i} className="flex gap-2 mb-2">
            <Select value={t.audience} onValueChange={(v) => { const copy = [...form.targets]; copy[i] = { ...copy[i], audience: v ?? "student" }; setForm((f) => ({ ...f, targets: copy })); }}><SelectTrigger className="w-24"><SelectValue /></SelectTrigger><SelectContent>{AUDIENCES.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent></Select>
            <Select value={t.classId} onValueChange={(v) => { const copy = [...form.targets]; copy[i] = { ...copy[i], classId: v ?? "" }; setForm((f) => ({ ...f, targets: copy })); }}><SelectTrigger className="flex-1"><SelectValue placeholder="All classes" /></SelectTrigger><SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select>
          </div>
        ))}
      </div>
      <Button onClick={submit} disabled={pending} className="w-full">Create notice</Button>
    </div>
  );
}
