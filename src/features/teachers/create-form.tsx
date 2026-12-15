"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Camera, Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { CredentialSlip } from "@/components/shared/credential-slip";
import { FormField } from "@/components/shared/form-field";
import { CheckCard, FormActions, FormSection } from "@/components/shared/form-section";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buildFormData } from "@/lib/form-data";
import { PhotoPicker } from "@/features/students/photo-picker";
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
      <div className="max-w-xl space-y-4 animate-in fade-in zoom-in-95 duration-500">
        <Alert className="border-success/30 bg-success/10">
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
        <FormSection title="Photo and login" description="Optional photo and a sign-in account." icon={<Camera />}>
          <FormField id="t-photo" label="Photo" className="sm:col-span-2">
            <PhotoPicker id="t-photo" error={photoError} onPhoto={onPhoto} />
          </FormField>
          <CheckCard
            title="Create a teacher login now"
            description="The username is the employee ID. A temporary password is shown once."
            {...form.register("createLogin")}
          />
        </FormSection>
        <FormActions>
          <Button type="button" variant="outline" nativeButton={false} render={<Link href="/admin/teachers" />}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />}
            Add teacher
          </Button>
        </FormActions>
      </form>
    </FormProvider>
  );
}
