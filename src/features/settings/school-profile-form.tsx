"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { FormField } from "@/components/shared/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveSchoolProfileAction } from "./actions";

const schema = z.object({
  name: z.string().trim().min(2, "Enter the school name").max(150),
  nameBn: z.string().trim().max(150),
  address: z.string().trim().max(300),
  phone: z.string().trim().max(40),
  email: z.union([z.literal(""), z.email("Enter a valid email")]),
  website: z.string().trim().max(200),
  eiin: z.string().trim().max(30),
  establishedYear: z.string().trim().regex(/^(|\d{4})$/, "Enter a 4-digit year"),
  motto: z.string().trim().max(200),
});
export type SchoolProfileValues = z.infer<typeof schema>;

export function SchoolProfileForm({ defaults }: { defaults: SchoolProfileValues }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { errors, isDirty },
  } = useForm<SchoolProfileValues>({ resolver: zodResolver(schema), defaultValues: defaults });

  const onSubmit = (values: SchoolProfileValues) => {
    setError(null);
    startTransition(async () => {
      const result = await saveSchoolProfileAction(values);
      if (!result.ok) {
        setError(result.message);
        for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
          if (field in values && messages[0]) setFieldError(field as keyof SchoolProfileValues, { message: messages[0] });
        }
        return;
      }
      toast.success("School profile saved");
      router.refresh();
    });
  };

  const field = (id: keyof SchoolProfileValues, label: string, extra?: { required?: boolean; type?: string; hint?: string; wide?: boolean }) => (
    <FormField
      id={`sp-${id}`}
      label={label}
      required={extra?.required}
      hint={extra?.hint}
      error={errors[id]?.message}
      className={extra?.wide ? "sm:col-span-2" : undefined}
    >
      <Input id={`sp-${id}`} type={extra?.type ?? "text"} aria-invalid={!!errors[id]} {...register(id)} />
    </FormField>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {field("name", "School name", { required: true })}
        {field("nameBn", "School name (Bangla)")}
        {field("address", "Address", { wide: true })}
        {field("phone", "Phone")}
        {field("email", "Email", { type: "email" })}
        {field("website", "Website")}
        {field("eiin", "EIIN")}
        {field("establishedYear", "Established year", { hint: "For example 1998" })}
        {field("motto", "Motto", { wide: true })}
      </div>
      <Button type="submit" disabled={pending || !isDirty}>
        {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
        Save school profile
      </Button>
    </form>
  );
}
