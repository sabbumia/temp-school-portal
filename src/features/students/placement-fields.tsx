"use client";

import { useFormContext } from "react-hook-form";
import { FormField } from "@/components/shared/form-field";
import { cn } from "@/lib/utils";
import type { AdmitStudentInput } from "./schemas";
import { Group, selectClass } from "./student-fields";

export interface SectionOption {
  id: string;
  label: string;
  free: number | null;
}

/** Admission: section, photo and the optional login. */
export function PlacementFields({
  sections,
  photoError,
  onPhoto,
}: {
  sections: SectionOption[];
  photoError: string | null;
  onPhoto: (file: File | null) => void;
}) {
  const {
    register,
    formState: { errors },
  } = useFormContext<AdmitStudentInput>();
  return (
    <Group title="Placement and login">
      <FormField id="a-section" label="Section" hint="Current session. Leave empty to place later." error={errors.sectionId?.message}>
        <select id="a-section" className={selectClass} {...register("sectionId")}>
          <option value="">Place later</option>
          {sections.map((s) => (
            <option key={s.id} value={s.id} disabled={s.free !== null && s.free <= 0}>
              {s.label}
              {s.free !== null ? (s.free <= 0 ? " (full)" : ` (${s.free} free)`) : ""}
            </option>
          ))}
        </select>
      </FormField>
      <FormField id="a-photo" label="Photo" hint="JPEG, PNG or WebP, 4 MB at most." error={photoError ?? undefined}>
        <input
          id="a-photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => onPhoto(e.target.files?.[0] ?? null)}
          className={cn(selectClass, "h-auto py-1.5")}
        />
      </FormField>
      <label className="flex items-start gap-2 text-sm sm:col-span-2">
        <input type="checkbox" className="mt-1 size-4" {...register("createLogin")} />
        <span>Create a student login now (username is the student ID; a temporary password is shown once).</span>
      </label>
    </Group>
  );
}
