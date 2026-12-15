"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { FormActions } from "@/components/shared/form-section";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { updateTeacherAction } from "./actions";
import { updateTeacherSchema, type UpdateTeacherInput } from "./schemas";
import { TeacherFields } from "./teacher-fields";

export function EditTeacherForm({ initial }: { initial: UpdateTeacherInput }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<UpdateTeacherInput>({ resolver: zodResolver(updateTeacherSchema), defaultValues: initial });

  function submit(values: UpdateTeacherInput) {
    setError(null);
    startTransition(async () => {
      const result = await updateTeacherAction(values);
      if (!result.ok) {
        setError(result.message);
        for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
          if (field in values && messages[0]) form.setError(field as keyof UpdateTeacherInput, { message: messages[0] });
        }
        return;
      }
      toast.success("Teacher updated");
      router.push(`/admin/teachers/${initial.id}`);
      router.refresh();
    });
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="max-w-4xl space-y-5" noValidate>
        {error && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <TeacherFields />
        <FormActions>
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
            Save changes
          </Button>
        </FormActions>
      </form>
    </FormProvider>
  );
}
