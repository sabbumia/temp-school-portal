"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { CredentialSlip } from "@/components/shared/credential-slip";
import { FormField } from "@/components/shared/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createAdminAction } from "./actions";

const schema = z.object({
  name: z.string().trim().min(2, "Enter the full name").max(120),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,40}$/, "Use 3-40 letters, digits, dot, dash or underscore"),
  email: z.union([z.literal(""), z.email("Enter a valid email")]),
});
type Values = z.infer<typeof schema>;

export function CreateAdminDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ username: string; password: string } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError: setFieldError,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: "", username: "", email: "" } });

  function close(next: boolean) {
    setOpen(next);
    if (!next) {
      // The temporary password is discarded with the dialog.
      setCreated(null);
      setError(null);
      reset();
    }
  }

  const onSubmit = (values: Values) => {
    setError(null);
    startTransition(async () => {
      const result = await createAdminAction(values);
      if (!result.ok) {
        setError(result.message);
        for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
          if (field in values && messages[0]) setFieldError(field as keyof Values, { message: messages[0] });
        }
        return;
      }
      setCreated({ username: result.data.username, password: result.data.temporaryPassword });
      toast.success("Admin account created");
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogTrigger render={<Button />}>
        <UserPlus className="size-4" aria-hidden /> Add administrator
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{created ? "Account created" : "Add administrator"}</DialogTitle>
          <DialogDescription>
            {created
              ? "Hand this slip to the new administrator. They must set a new password at first sign-in."
              : "Student and teacher logins are created together with their records."}
          </DialogDescription>
        </DialogHeader>

        {created ? (
          <CredentialSlip username={created.username} password={created.password} />
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {error && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <FormField id="admin-name" label="Full name" required error={errors.name?.message}>
              <Input id="admin-name" autoComplete="off" aria-invalid={!!errors.name} {...register("name")} />
            </FormField>
            <FormField id="admin-username" label="Username" required error={errors.username?.message} hint="Lowercase letters, digits, dot, dash or underscore.">
              <Input id="admin-username" autoComplete="off" autoCapitalize="none" aria-invalid={!!errors.username} {...register("username")} />
            </FormField>
            <FormField id="admin-email" label="Email (optional)" error={errors.email?.message}>
              <Input id="admin-email" type="email" autoComplete="off" aria-invalid={!!errors.email} {...register("email")} />
            </FormField>
            <Button type="submit" className="w-full" disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Create account
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
