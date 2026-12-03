"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { createSessionSchema, type CreateSessionInput } from "./schemas";
import type { ActionResult } from "@/lib/action-result";

interface Props {
  existing?: { id: string; name: string; startDate: string; endDate: string; isCurrent: boolean } | null;
  onDone: () => void;
  action: (input: CreateSessionInput) => Promise<ActionResult<unknown>>;
}

export function SessionForm({ existing, onDone, action }: Props) {
  const [pending, startTransition] = useTransition();
  const form = useForm<CreateSessionInput>({
    resolver: zodResolver(createSessionSchema),
    defaultValues: existing ?? { name: "", startDate: "", endDate: "", isCurrent: false },
  });

  function submit(values: CreateSessionInput) {
    startTransition(async () => {
      const r = await action(values);
      if (r.ok) { toast.success(existing ? "Session updated" : "Session created"); onDone(); }
      else toast.error(r.message);
    });
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
      <div><Label htmlFor="name">Name</Label><Input id="name" {...form.register("name")} placeholder="2026-2027" /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor="startDate">Start date</Label><Input id="startDate" type="date" {...form.register("startDate")} /></div>
        <div><Label htmlFor="endDate">End date</Label><Input id="endDate" type="date" {...form.register("endDate")} /></div>
      </div>
      <div className="flex items-center gap-2">
        <Switch id="isCurrent" checked={form.watch("isCurrent")} onCheckedChange={(v) => form.setValue("isCurrent", v)} />
        <Label htmlFor="isCurrent">Set as current session</Label>
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending && <Loader2 className="size-4 animate-spin" />}
        {existing ? "Save changes" : "Create session"}
      </Button>
    </form>
  );
}
