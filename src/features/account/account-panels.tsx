"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut, Phone } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signOutOtherDevicesAction, updateOwnPhoneAction } from "./actions";

export function SignOutOthersButton({ otherCount }: { otherCount: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={pending || otherCount === 0}
      onClick={() =>
        startTransition(async () => {
          const result = await signOutOtherDevicesAction({});
          if (!result.ok) {
            toast.error(result.message);
            return;
          }
          toast.success(`Signed out ${result.data.count} other device(s)`);
          router.refresh();
        })
      }
    >
      {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LogOut className="size-4" aria-hidden />}
      Sign out other devices
    </Button>
  );
}

export function PhoneForm({ phone }: { phone: string }) {
  const router = useRouter();
  const [value, setValue] = useState(phone);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await updateOwnPhoneAction({ phone: value });
          if (!result.ok) {
            setError(result.fieldErrors?.phone?.[0] ?? result.message);
            return;
          }
          toast.success("Phone number saved");
          router.refresh();
        });
      }}
    >
      <FormField id="own-phone" label="Phone number" error={error ?? undefined} className="sm:w-64">
        <Input id="own-phone" type="tel" value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={!!error} />
      </FormField>
      <Button type="submit" disabled={pending || value.trim() === phone}>
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Phone className="size-4" aria-hidden />}
        Save phone
      </Button>
    </form>
  );
}
