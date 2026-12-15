"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImageUp, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { PHOTO_MAX_BYTES } from "./schemas";

/**
 * Photo chooser with a live preview. It reports the chosen file to the parent,
 * which keeps validation and upload exactly as before.
 */
export function PhotoPicker({
  id,
  error,
  onPhoto,
}: {
  id: string;
  error?: string | null;
  onPhoto: (file: File | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);

  // Release the object URL when the preview changes or the picker unmounts.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function choose(file: File | null) {
    onPhoto(file);
    if (!file || file.size > PHOTO_MAX_BYTES) {
      setPreview(null);
      setName(null);
      return;
    }
    setPreview(URL.createObjectURL(file));
    setName(file.name);
  }

  function clear() {
    if (input.current) input.current.value = "";
    choose(null);
  }

  return (
    <div className="flex items-center gap-4 rounded-xl border border-dashed bg-muted/30 p-3">
      <Avatar className="size-16 ring-2 ring-background">
        {preview && <AvatarImage src={preview} alt="Selected photo preview" />}
        <AvatarFallback className="bg-primary/10 text-primary">
          <ImageUp className="size-6" aria-hidden />
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1 space-y-1.5">
        <input
          ref={input}
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => choose(e.target.files?.[0] ?? null)}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
            <Camera className="size-4" aria-hidden /> {preview ? "Change photo" : "Choose photo"}
          </Button>
          {preview && (
            <Button type="button" variant="ghost" size="sm" onClick={clear}>
              <X className="size-4" aria-hidden /> Remove
            </Button>
          )}
        </div>
        <p className="truncate text-xs text-muted-foreground">
          {name ?? "JPEG, PNG or WebP, 4 MB at most."}
        </p>
        {error && (
          <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
