"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { createSubjectSchema, SUBJECT_TYPES, type CreateSubjectInput } from "./schemas";
import type { ActionResult } from "@/lib/action-result";

interface Props {
  existing?: { id: string; name: string; nameBn: string | null; code: string; subjectType: string; isActive: boolean } | null;
  onDone: () => void;
  action: (input: CreateSubjectInput) => Promise<ActionResult<unknown>>;
}

export function SubjectForm({ existing, onDone, action }: Props) {
  const [pending, startTransition] = useTransition();
  const form = useForm<CreateSubjectInput>({
    resolver: zodResolver(createSubjectSchema),
    defaultValues: existing ? { name: existing.name, nameBn: existing.nameBn ?? "", code: existing.code, subjectType: existing.subjectType as typeof SUBJECT_TYPES[number], isActive: existing.isActive } : { name: "", nameBn: "", code: "", subjectType: "core" as const, isActive: true },
  });

  function submit(values: CreateSubjectInput) {
    startTransition(async () => {
      const r = await action(values);
      if (r.ok) { toast.success(existing ? "Subject updated" : "Subject created"); onDone(); }
      else toast.error(r.message);
    });
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
      <div><Label htmlFor="name">Name</Label><Input id="name" {...form.register("name")} placeholder="Mathematics" /></div>
      <div><Label htmlFor="nameBn">Bangla name (optional)</Label><Input id="nameBn" {...form.register("nameBn")} /></div>
      <div><Label htmlFor="code">Code</Label><Input id="code" {...form.register("code")} placeholder="MATH" /></div>
      <div>
        <Label>Type</Label>
        <Select value={form.watch("subjectType")} onValueChange={(v) => form.setValue("subjectType", v as typeof SUBJECT_TYPES[number])}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{SUBJECT_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="flex items-center gap-2">
        <Switch id="isActive" checked={form.watch("isActive")} onCheckedChange={(v) => form.setValue("isActive", v)} />
        <Label htmlFor="isActive">Active</Label>
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending && <Loader2 className="size-4 animate-spin" />}
        {existing ? "Save changes" : "Create subject"}
      </Button>
    </form>
  );
}
