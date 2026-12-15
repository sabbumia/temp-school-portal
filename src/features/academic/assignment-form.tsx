"use client";

import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createAssignmentSchema, type CreateAssignmentInput } from "./schemas";
import { sectionOptionsQuery, subjectOptionsQuery, teacherOptionsQuery } from "./query-actions";
import type { ActionResult } from "@/lib/action-result";
import type { listSessions } from "./queries";

export function AssignmentForm({ sessions, onDone, action }: { sessions: Awaited<ReturnType<typeof listSessions>>; onDone: () => void; action: (input: CreateAssignmentInput) => Promise<ActionResult<unknown>> }) {
  const [pending, startTransition] = useTransition();
  const [teachers, setTeachers] = useState<{ id: string; name: string }[]>([]);
  const [secOptions, setSecOptions] = useState<{ id: string; label: string }[]>([]);
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const form = useForm<CreateAssignmentInput>({
    resolver: zodResolver(createAssignmentSchema),
    defaultValues: { sessionId: "", teacherId: "", sectionId: "", subjectId: "" },
  });

  useEffect(() => {
    teacherOptionsQuery({}).then(setTeachers).catch(() => toast.error("Could not load teachers."));
    subjectOptionsQuery({}).then(setSubjects).catch(() => toast.error("Could not load subjects."));
  }, []);
  const sessionId = form.watch("sessionId");
  useEffect(() => {
    if (!sessionId) { setSecOptions([]); return; }
    sectionOptionsQuery({ sessionId }).then(setSecOptions).catch(() => toast.error("Could not load sections."));
  }, [sessionId]);

  function submit(values: CreateAssignmentInput) {
    startTransition(async () => {
      const r = await action(values);
      if (r.ok) { toast.success("Teacher assigned"); onDone(); }
      else toast.error(r.message);
    });
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
      <div>
        <Label>Session</Label>
        <Select value={form.watch("sessionId") ?? ""} onValueChange={(v) => form.setValue("sessionId", v ?? "")}>
          <SelectTrigger><SelectValue placeholder="Choose a session" /></SelectTrigger>
          <SelectContent>{sessions.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label>Teacher</Label>
        <Select value={form.watch("teacherId") ?? ""} onValueChange={(v) => form.setValue("teacherId", v ?? "")}>
          <SelectTrigger><SelectValue placeholder="Choose a teacher" /></SelectTrigger>
          <SelectContent>{teachers.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label>Section</Label>
        <Select value={form.watch("sectionId") ?? ""} onValueChange={(v) => form.setValue("sectionId", v ?? "")}>
          <SelectTrigger><SelectValue placeholder="Choose a section" /></SelectTrigger>
          <SelectContent>{secOptions.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label>Subject</Label>
        <Select value={form.watch("subjectId") ?? ""} onValueChange={(v) => form.setValue("subjectId", v ?? "")}>
          <SelectTrigger><SelectValue placeholder="Choose a subject" /></SelectTrigger>
          <SelectContent>{subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending && <Loader2 className="size-4 animate-spin" />}
        Assign teacher
      </Button>
    </form>
  );
}
