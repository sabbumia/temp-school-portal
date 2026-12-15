"use client";

import { useFormContext } from "react-hook-form";
import { FormField } from "@/components/shared/form-field";
import { CheckCard } from "@/components/shared/form-section";
import { PhotoPicker } from "./photo-picker";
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
      <FormField id="a-photo" label="Photo" error={undefined}>
        <PhotoPicker id="a-photo" error={photoError} onPhoto={onPhoto} />
      </FormField>
      <CheckCard
        title="Create a student login now"
        description="The username is the student ID. A temporary password is shown once."
        {...register("createLogin")}
      />
    </Group>
  );
}
