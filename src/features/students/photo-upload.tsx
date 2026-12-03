"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { buildFormData } from "@/lib/form-data";
import { PHOTO_MAX_BYTES } from "./schemas";

/**
 * Photo replacement. Shared by students and teachers: pass the server action
 * that takes a FormData with `id` and `file`.
 */
export function PhotoUpload({
  id,
  action,
  hasPhoto,
}: {
  id: string;
  action: (formData: FormData) => Promise<{ ok: true; data: unknown } | { ok: false; message: string }>;
  hasPhoto: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onChange(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (file.size > PHOTO_MAX_BYTES) {
      setError("The photo is too large (4 MB at most).");
      return;
    }
    startTransition(async () => {
      const result = await action(buildFormData({ id }, file));
      if (input.current) input.current.value = "";
      if (!result.ok) {
        setError(result.message);
        return;
      }
      toast.success("Photo updated");
      router.refresh();
    });
  }

  return (
    <div className="no-print space-y-1">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        id={`photo-${id}`}
        aria-label="Choose a photo"
        onChange={(e) => onChange(e.target.files?.[0])}
      />
      <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => input.current?.click()}>
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Camera className="size-4" aria-hidden />}
        {hasPhoto ? "Replace photo" : "Add photo"}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
