"use client";

import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { createClassSubjectSchema, type CreateClassSubjectInput } from "./schemas";
import { subjectOptionsQuery } from "./query-actions";
import type { ActionResult } from "@/lib/action-result";
import type { listSessions, classOptions } from "./queries";

interface Props {
  existing?: { id: string; sessionId: string; classId: string; subjectId: string; isOptional: boolean; fullMarks: string; passMarks: string; countsInTotal: boolean; sortOrder: number } | null;
  sessions: Awaited<ReturnType<typeof listSessions>>;
  classes: Awaited<ReturnType<typeof classOptions>>;
  onDone: () => void;
  action: (input: CreateClassSubjectInput) => Promise<ActionResult<unknown>>;
}

export function ClassSubjectForm({ existing, sessions, classes, onDone, action }: Props) {
  const [pending, startTransition] = useTransition();
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const form = useForm<CreateClassSubjectInput>({
    resolver: zodResolver(createClassSubjectSchema),
    defaultValues: existing ?? { sessionId: "", classId: "", subjectId: "", isOptional: false, fullMarks: "100", passMarks: "33", countsInTotal: true, sortOrder: 0 },
  });

  useEffect(() => {
    subjectOptionsQuery({}).then(setSubjects).catch(() => toast.error("Could not load subjects."));
  }, []);

  function submit(values: CreateClassSubjectInput) {
    startTransition(async () => {
      const r = await action(values);
      if (r.ok) { toast.success(existing ? "Updated" : "Added"); onDone(); }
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
        <Label>Class</Label>
        <Select value={form.watch("classId") ?? ""} onValueChange={(v) => form.setValue("classId", v ?? "")}>
          <SelectTrigger><SelectValue placeholder="Choose a class" /></SelectTrigger>
          <SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label>Subject</Label>
        <Select value={form.watch("subjectId") ?? ""} onValueChange={(v) => form.setValue("subjectId", v ?? "")}>
          <SelectTrigger><SelectValue placeholder="Choose a subject" /></SelectTrigger>
          <SelectContent>{subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor="fullMarks">Full marks</Label><Input id="fullMarks" {...form.register("fullMarks")} /></div>
        <div><Label htmlFor="passMarks">Pass marks</Label><Input id="passMarks" {...form.register("passMarks")} /></div>
      </div>
      <div><Label htmlFor="sortOrder">Sort order</Label><Input id="sortOrder" type="number" {...form.register("sortOrder", { valueAsNumber: true })} /></div>
      <div className="flex items-center gap-2">
        <Switch id="isOptional" checked={form.watch("isOptional")} onCheckedChange={(v) => form.setValue("isOptional", v)} />
        <Label htmlFor="isOptional">Optional subject</Label>
      </div>
      <div className="flex items-center gap-2">
        <Switch id="countsInTotal" checked={form.watch("countsInTotal")} onCheckedChange={(v) => form.setValue("countsInTotal", v)} />
        <Label htmlFor="countsInTotal">Counts in total</Label>
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending && <Loader2 className="size-4 animate-spin" />}
        {existing ? "Save changes" : "Add subject"}
      </Button>
    </form>
  );
}
