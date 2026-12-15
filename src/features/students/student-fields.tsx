"use client";

import { HeartHandshake, Lock, MapPinned, School, UserRound, Users } from "lucide-react";
import { useFormContext } from "react-hook-form";
import type { z } from "zod";
import { FormField } from "@/components/shared/form-field";
import { CheckCard, FormSection } from "@/components/shared/form-section";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BLOOD_GROUPS, GENDERS, GENDER_LABEL, type GuardianInput, type studentCoreFields } from "./schemas";

export type PersonFormValues = z.infer<typeof studentCoreFields> & { guardian: GuardianInput };

export const selectClass =
  "h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm transition-colors outline-none hover:border-ring/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

const GROUP_ICONS: Record<string, React.ReactNode> = {
  Student: <UserRound />,
  "Previous school": <School />,
  Internal: <Lock />,
  Family: <Users />,
  "Guardian and family": <HeartHandshake />,
  "Placement and login": <MapPinned />,
};

export function Group({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <FormSection title={title} description={description} icon={GROUP_ICONS[title]}>
      {children}
    </FormSection>
  );
}

/** Student details. Used by the admission form and the Admin edit form. */
export function StudentDetailFields() {
  const {
    register,
    formState: { errors: e },
  } = useFormContext<PersonFormValues>();
  return (
    <>
      <Group title="Student">
        <FormField id="s-fullName" label="Full name" required error={e.fullName?.message}>
          <Input id="s-fullName" autoComplete="off" aria-invalid={!!e.fullName} {...register("fullName")} />
        </FormField>
        <FormField id="s-fullNameBn" label="Name in Bangla" error={e.fullNameBn?.message}>
          <Input id="s-fullNameBn" autoComplete="off" {...register("fullNameBn")} />
        </FormField>
        <FormField id="s-gender" label="Gender" required error={e.gender?.message}>
          <select id="s-gender" className={selectClass} {...register("gender")}>
            {GENDERS.map((g) => (
              <option key={g} value={g}>
                {GENDER_LABEL[g]}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="s-dob" label="Date of birth" required error={e.dateOfBirth?.message}>
          <Input id="s-dob" type="date" aria-invalid={!!e.dateOfBirth} {...register("dateOfBirth")} />
        </FormField>
        <FormField id="s-birthReg" label="Birth registration no." hint="10-20 digits" error={e.birthRegistrationNo?.message}>
          <Input id="s-birthReg" inputMode="numeric" autoComplete="off" {...register("birthRegistrationNo")} />
        </FormField>
        <FormField id="s-blood" label="Blood group" error={e.bloodGroup?.message}>
          <select id="s-blood" className={selectClass} {...register("bloodGroup")}>
            <option value="">Not recorded</option>
            {BLOOD_GROUPS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="s-religion" label="Religion" error={e.religion?.message}>
          <Input id="s-religion" {...register("religion")} />
        </FormField>
        <FormField id="s-nationality" label="Nationality" error={e.nationality?.message}>
          <Input id="s-nationality" {...register("nationality")} />
        </FormField>
        <FormField id="s-phone" label="Student phone" error={e.phone?.message}>
          <Input id="s-phone" inputMode="tel" {...register("phone")} />
        </FormField>
        <FormField id="s-admissionDate" label="Admission date" required error={e.admissionDate?.message}>
          <Input id="s-admissionDate" type="date" aria-invalid={!!e.admissionDate} {...register("admissionDate")} />
        </FormField>
        <FormField id="s-present" label="Present address" className="sm:col-span-2" error={e.presentAddress?.message}>
          <Textarea id="s-present" rows={2} {...register("presentAddress")} />
        </FormField>
        <FormField id="s-permanent" label="Permanent address" className="sm:col-span-2" error={e.permanentAddress?.message}>
          <Textarea id="s-permanent" rows={2} {...register("permanentAddress")} />
        </FormField>
      </Group>

      <Group title="Previous school">
        <FormField id="s-prevSchool" label="School name" error={e.previousSchoolName?.message}>
          <Input id="s-prevSchool" {...register("previousSchoolName")} />
        </FormField>
        <FormField id="s-prevClass" label="Class completed" error={e.previousClass?.message}>
          <Input id="s-prevClass" {...register("previousClass")} />
        </FormField>
        <FormField id="s-prevTc" label="Transfer certificate no." error={e.previousSchoolTcNo?.message}>
          <Input id="s-prevTc" {...register("previousSchoolTcNo")} />
        </FormField>
        <FormField id="s-prevNotes" label="Notes" error={e.previousSchoolNotes?.message}>
          <Input id="s-prevNotes" {...register("previousSchoolNotes")} />
        </FormField>
      </Group>

      <Group title="Internal">
        <FormField id="s-internal" label="Internal notes" hint="Visible to Admin only." className="sm:col-span-2" error={e.internalNotes?.message}>
          <Textarea id="s-internal" rows={2} {...register("internalNotes")} />
        </FormField>
        <CheckCard
          title="Data use acknowledged"
          description="The guardian has been told how this school stores and uses the student's data."
          {...register("guardianAccessAcknowledged")}
        />
      </Group>
    </>
  );
}
