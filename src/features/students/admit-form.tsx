"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { FormActions } from "@/components/shared/form-section";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buildFormData } from "@/lib/form-data";
import { admitStudentAction } from "./actions";
import { blankAdmission } from "./admit-defaults";
import { AdmittedPanel, DuplicatePanel, type AdmittedSummary } from "./admit-panels";
import type { DuplicateMatch } from "./duplicates";
import { FamilyPicker, type FamilyChoice } from "./family-picker";
import { GuardianFields } from "./guardian-fields";
import { PlacementFields, type SectionOption } from "./placement-fields";
import { PHOTO_MAX_BYTES, admitStudentSchema, type AdmitStudentInput } from "./schemas";
import { Group, StudentDetailFields } from "./student-fields";

export type { SectionOption };

export function AdmitForm({ sections, today }: { sections: SectionOption[]; today: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [family, setFamily] = useState<FamilyChoice | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [matches, setMatches] = useState<DuplicateMatch[] | null>(null);
  const [done, setDone] = useState<AdmittedSummary | null>(null);

  const form = useForm<AdmitStudentInput>({ resolver: zodResolver(admitStudentSchema), defaultValues: blankAdmission(today) });
  const {
    handleSubmit,
    setValue,
    setError: setFieldError,
    control,
    formState: { errors },
  } = form;
  const mode = useWatch({ control, name: "familyMode" });

  function chooseMode(next: "new" | "existing") {
    setValue("familyMode", next);
    if (next === "new") {
      setFamily(null);
      setValue("familyId", "");
    }
  }

  function pickFamily(f: FamilyChoice | null) {
    setFamily(f);
    setValue("familyId", f?.id ?? "", { shouldValidate: true });
  }

  function onPhoto(file: File | null) {
    setPhotoError(null);
    if (file && file.size > PHOTO_MAX_BYTES) {
      setPhoto(null);
      setPhotoError("The photo is too large (4 MB at most).");
      return;
    }
    setPhoto(file);
  }

  function submit(values: AdmitStudentInput) {
    setError(null);
    startTransition(async () => {
      const result = await admitStudentAction(buildFormData(values, photo));
      if (!result.ok) {
        setError(result.message);
        for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
          if (messages[0]) setFieldError(field as keyof AdmitStudentInput, { message: messages[0] });
        }
        return;
      }
      if (result.data.status === "duplicates") {
        setMatches(result.data.matches);
        return;
      }
      const d = result.data;
      setMatches(null);
      setDone({
        id: d.student.id,
        name: d.student.fullName,
        studentCode: d.student.studentCode,
        admissionNo: d.student.admissionNo,
        rollNo: d.rollNo,
        login: d.login,
      });
      toast.success(`${d.student.fullName} admitted`);
      router.refresh();
    });
  }

  if (done) return <AdmittedPanel done={done} />;

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(submit)} className="max-w-4xl space-y-5" noValidate>
        {error && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {matches && (
          <DuplicatePanel
            matches={matches}
            pending={pending}
            onCancel={() => setMatches(null)}
            onConfirm={() => {
              setValue("confirmDuplicates", true);
              void handleSubmit(submit)();
            }}
          />
        )}

        <StudentDetailFields />

        <Group title="Family">
          <div className="flex flex-wrap gap-2 sm:col-span-2" role="group" aria-label="Family">
            {(["new", "existing"] as const).map((m) => (
              <Button key={m} type="button" size="sm" variant={mode === m ? "default" : "outline"} onClick={() => chooseMode(m)}>
                {m === "new" ? "New family" : "Existing family (sibling)"}
              </Button>
            ))}
          </div>
          {mode === "existing" && (
            <div className="sm:col-span-2">
              <FamilyPicker selected={family} onSelect={pickFamily} />
              {errors.familyId?.message && (
                <p role="alert" className="mt-1 text-sm text-destructive">
                  {errors.familyId.message}
                </p>
              )}
            </div>
          )}
        </Group>
        {mode === "new" && <GuardianFields />}

        <PlacementFields sections={sections} photoError={photoError} onPhoto={onPhoto} />

        <FormActions>
          <Button type="button" variant="outline" nativeButton={false} render={<Link href="/admin/students" />}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />}
            Admit student
          </Button>
        </FormActions>
      </form>
    </FormProvider>
  );
}
