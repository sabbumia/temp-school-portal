"use client";

import { useFormContext } from "react-hook-form";
import { FormField } from "@/components/shared/form-field";
import { Input } from "@/components/ui/input";
import type { GuardianInput } from "./schemas";
import { Group, type PersonFormValues } from "./student-fields";

/** Guardian details: for a new family at admission, and in the Admin edit form. */
export function GuardianFields() {
  const {
    register,
    formState: { errors },
  } = useFormContext<PersonFormValues>();
  const g = errors.guardian;
  const f = (name: keyof GuardianInput) => register(`guardian.${name}` as const);
  return (
    <Group title="Guardian and family">
      <FormField id="g-father" label="Father's name" error={g?.fatherName?.message}>
        <Input id="g-father" autoComplete="off" aria-invalid={!!g?.fatherName} {...f("fatherName")} />
      </FormField>
      <FormField id="g-fatherOcc" label="Father's occupation" error={g?.fatherOccupation?.message}>
        <Input id="g-fatherOcc" {...f("fatherOccupation")} />
      </FormField>
      <FormField id="g-mother" label="Mother's name" error={g?.motherName?.message}>
        <Input id="g-mother" autoComplete="off" {...f("motherName")} />
      </FormField>
      <FormField id="g-motherOcc" label="Mother's occupation" error={g?.motherOccupation?.message}>
        <Input id="g-motherOcc" {...f("motherOccupation")} />
      </FormField>
      <FormField id="g-name" label="Guardian's name" hint="If someone other than a parent." error={g?.guardianName?.message}>
        <Input id="g-name" autoComplete="off" {...f("guardianName")} />
      </FormField>
      <FormField id="g-relation" label="Relationship" error={g?.guardianRelationship?.message}>
        <Input id="g-relation" {...f("guardianRelationship")} />
      </FormField>
      <FormField id="g-phone" label="Guardian phone" required error={g?.guardianPhone?.message}>
        <Input id="g-phone" inputMode="tel" aria-invalid={!!g?.guardianPhone} {...f("guardianPhone")} />
      </FormField>
      <FormField id="g-alt" label="Alternative phone" error={g?.guardianAltPhone?.message}>
        <Input id="g-alt" inputMode="tel" {...f("guardianAltPhone")} />
      </FormField>
      <FormField id="g-occ" label="Guardian's occupation" error={g?.guardianOccupation?.message}>
        <Input id="g-occ" {...f("guardianOccupation")} />
      </FormField>
      <FormField id="g-address" label="Guardian's address" error={g?.guardianAddress?.message}>
        <Input id="g-address" {...f("guardianAddress")} />
      </FormField>
      <FormField id="g-emName" label="Emergency contact" error={g?.emergencyContactName?.message}>
        <Input id="g-emName" {...f("emergencyContactName")} />
      </FormField>
      <FormField id="g-emPhone" label="Emergency phone" required error={g?.emergencyContactPhone?.message}>
        <Input id="g-emPhone" inputMode="tel" aria-invalid={!!g?.emergencyContactPhone} {...f("emergencyContactPhone")} />
      </FormField>
      <FormField id="g-emRel" label="Emergency relation" error={g?.emergencyContactRelation?.message}>
        <Input id="g-emRel" {...f("emergencyContactRelation")} />
      </FormField>
      <FormField id="g-notes" label="Family notes" hint="Visible to Admin only." error={g?.notes?.message}>
        <Input id="g-notes" {...f("notes")} />
      </FormField>
    </Group>
  );
}
