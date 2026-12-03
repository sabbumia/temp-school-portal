"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { addSalaryAction } from "./actions";
import { salarySchema, type SalaryInput } from "./schemas";

export function SalaryDialog({ teacherId, today }: { teacherId: string; today: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    setError: setFieldError,
    formState: { errors },
  } = useForm<SalaryInput>({
    resolver: zodResolver(salarySchema),
    defaultValues: { teacherId, effectiveFrom: today, basicAmount: "", allowances: "0", deductions: "0", notes: "" },
  });

  function submit(values: SalaryInput) {
    setError(null);
    startTransition(async () => {
      const result = await addSalaryAction(values);
      if (!result.ok) {
        setError(result.message);
        for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
          if (field in values && messages[0]) setFieldError(field as keyof SalaryInput, { message: messages[0] });
        }
        return;
      }
      toast.success("Salary record added");
      setOpen(false);
      reset();
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" />}>
        <Plus className="size-4" aria-hidden /> Add salary record
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add salary record</DialogTitle>
          <DialogDescription>Records are never edited: add a new one with the date it takes effect.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
          {error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <FormField id="sal-from" label="Effective from" required error={errors.effectiveFrom?.message}>
            <Input id="sal-from" type="date" {...register("effectiveFrom")} />
          </FormField>
          <FormField id="sal-basic" label="Basic amount" required error={errors.basicAmount?.message}>
            <Input id="sal-basic" inputMode="decimal" {...register("basicAmount")} />
          </FormField>
          <FormField id="sal-allow" label="Allowances" error={errors.allowances?.message}>
            <Input id="sal-allow" inputMode="decimal" {...register("allowances")} />
          </FormField>
          <FormField id="sal-deduct" label="Deductions" error={errors.deductions?.message}>
            <Input id="sal-deduct" inputMode="decimal" {...register("deductions")} />
          </FormField>
          <FormField id="sal-notes" label="Notes" error={errors.notes?.message}>
            <Input id="sal-notes" {...register("notes")} />
          </FormField>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            Save
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
