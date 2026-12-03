"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { updateContactAction } from "./actions";
import { BLOOD_GROUPS, updateContactSchema, type UpdateContactInput } from "./schemas";
import { selectClass } from "./student-fields";

/**
 * Contact details only: phone, addresses and blood group. This is all a
 * teacher with the optional students.update permission may change, and only for
 * students in their own sections (enforced again on the server).
 */
export function ContactDialog({ initial }: { initial: UpdateContactInput }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { errors },
  } = useForm<UpdateContactInput>({ resolver: zodResolver(updateContactSchema), defaultValues: initial });

  function submit(values: UpdateContactInput) {
    setError(null);
    startTransition(async () => {
      const result = await updateContactAction(values);
      if (!result.ok) {
        setError(result.message);
        for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
          if (field in values && messages[0]) setFieldError(field as keyof UpdateContactInput, { message: messages[0] });
        }
        return;
      }
      toast.success("Contact details updated");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <Pencil className="size-4" aria-hidden /> Edit contact details
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit contact details</DialogTitle>
          <DialogDescription>Phone, addresses and blood group. Other fields are managed by an Admin.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
          {error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <FormField id="c-phone" label="Student phone" error={errors.phone?.message}>
            <Input id="c-phone" inputMode="tel" {...register("phone")} />
          </FormField>
          <FormField id="c-blood" label="Blood group" error={errors.bloodGroup?.message}>
            <select id="c-blood" className={selectClass} {...register("bloodGroup")}>
              <option value="">Not recorded</option>
              {BLOOD_GROUPS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="c-present" label="Present address" error={errors.presentAddress?.message}>
            <Textarea id="c-present" rows={2} {...register("presentAddress")} />
          </FormField>
          <FormField id="c-permanent" label="Permanent address" error={errors.permanentAddress?.message}>
            <Textarea id="c-permanent" rows={2} {...register("permanentAddress")} />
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
