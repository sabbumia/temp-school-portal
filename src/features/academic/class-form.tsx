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
import { createClassSchema, type CreateClassInput } from "./schemas";
import type { ActionResult } from "@/lib/action-result";

interface Props {
  existing?: { id: string; name: string; code: string; levelOrder: number; promotesToClassId: string | null; isActive: boolean } | null;
  onDone: () => void;
  action: (input: CreateClassInput) => Promise<ActionResult<unknown>>;
}

export function ClassForm({ existing, onDone, action }: Props) {
  const [pending, startTransition] = useTransition();
  const form = useForm<CreateClassInput>({
    resolver: zodResolver(createClassSchema),
    defaultValues: existing ? { name: existing.name, code: existing.code, levelOrder: existing.levelOrder, promotesToClassId: existing.promotesToClassId ?? "", isActive: existing.isActive } : { name: "", code: "", levelOrder: 1, promotesToClassId: "", isActive: true },
  });

  function submit(values: CreateClassInput) {
    startTransition(async () => {
      const r = await action(values);
      if (r.ok) { toast.success(existing ? "Class updated" : "Class created"); onDone(); }
      else toast.error(r.message);
    });
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
      <div><Label htmlFor="name">Name</Label><Input id="name" {...form.register("name")} placeholder="Class 1" /></div>
      <div><Label htmlFor="code">Code</Label><Input id="code" {...form.register("code")} placeholder="C1" /></div>
      <div><Label htmlFor="levelOrder">Sort order</Label><Input id="levelOrder" type="number" {...form.register("levelOrder", { valueAsNumber: true })} /></div>
      <div><Label htmlFor="promotesToClassId">Promotes to class ID (optional)</Label><Input id="promotesToClassId" {...form.register("promotesToClassId")} placeholder="UUID of the next class" /></div>
      <div className="flex items-center gap-2">
        <Switch id="isActive" checked={form.watch("isActive")} onCheckedChange={(v) => form.setValue("isActive", v)} />
        <Label htmlFor="isActive">Active</Label>
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending && <Loader2 className="size-4 animate-spin" />}
        {existing ? "Save changes" : "Create class"}
      </Button>
    </form>
  );
}
