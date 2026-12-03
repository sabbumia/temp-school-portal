"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { CredentialSlip } from "@/components/shared/credential-slip";
import { FormField } from "@/components/shared/form-field";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buildFormData } from "@/lib/form-data";
import { cn } from "@/lib/utils";
import { selectClass } from "@/features/students/student-fields";
import { PHOTO_MAX_BYTES } from "@/features/students/schemas";
import { createTeacherAction } from "./actions";
import { EMPTY_TEACHER, createTeacherSchema, type CreateTeacherInput } from "./schemas";
import { TeacherFields } from "./teacher-fields";

type Done = { id: string; fullName: string; employeeId: string; login: { username: string; temporaryPassword: string } | null };

export function CreateTeacherForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const form = useForm<CreateTeacherInput>({
    resolver: zodResolver(createTeacherSchema),
    defaultValues: { ...EMPTY_TEACHER, createLogin: true },
  });

  function onPhoto(file: File | null) {
    setPhotoError(null);
    if (file && file.size > PHOTO_MAX_BYTES) {
      setPhoto(null);
      setPhotoError("The photo is too large (4 MB at most).");
      return;
    }
    setPhoto(file);
  }

  function submit(values: CreateTeacherInput) {
    setError(null);
    startTransition(async () => {
      const result = await createTeacherAction(buildFormData(values, photo));
      if (!result.ok) {
        setError(result.message);
        for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
          if (field in values && messages[0]) form.setError(field as keyof CreateTeacherInput, { message: messages[0] });
        }
        return;
      }
      setDone(result.data);
      toast.success(`${result.data.fullName} added`);
      router.refresh();
    });
  }

  if (done) {
    return (
      <div className="max-w-xl space-y-4">
        <Alert>
          <AlertTitle>{done.fullName} has been added</AlertTitle>
          <AlertDescription>Employee ID {done.employeeId}</AlertDescription>
        </Alert>
        {done.login ? (
          <CredentialSlip username={done.login.username} password={done.login.temporaryPassword} />
        ) : (
          <p className="text-sm text-muted-foreground">No login was created.</p>
        )}
        <div className="no-print flex flex-wrap gap-2">
          <Button nativeButton={false} render={<Link href={`/admin/teachers/${done.id}`} />}>
            Open profile
          </Button>
          <Button variant="outline" onClick={() => window.location.reload()}>
            Add another
          </Button>
        </div>
      </div>
    );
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
        <fieldset className="space-y-3 rounded-xl border p-4">
          <legend className="px-1 text-sm font-semibold">Photo and login</legend>
          <FormField id="t-photo" label="Photo" hint="JPEG, PNG or WebP, 4 MB at most." error={photoError ?? undefined}>
            <input
              id="t-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => onPhoto(e.target.files?.[0] ?? null)}
              className={cn(selectClass, "h-auto py-1.5")}
            />
          </FormField>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1 size-4" {...form.register("createLogin")} />
            <span>Create a teacher login now (username is the employee ID; a temporary password is shown once).</span>
          </label>
        </fieldset>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Add teacher
        </Button>
      </form>
    </FormProvider>
  );
}
