"use client";

import { BriefcaseBusiness, PhoneCall, UserRound } from "lucide-react";
import { useFormContext } from "react-hook-form";
import type { z } from "zod";
import { FormField } from "@/components/shared/form-field";
import { CheckCard, FormSection } from "@/components/shared/form-section";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { selectClass } from "@/features/students/student-fields";
import { TEACHER_GENDERS, type teacherFields } from "./schemas";

export type TeacherFormValues = z.infer<typeof teacherFields>;

const GENDER_TEXT: Record<(typeof TEACHER_GENDERS)[number], string> = { male: "Male", female: "Female", other: "Other" };

/** Teacher details, shared by the create form and the edit form. */
export function TeacherFields() {
  const {
    register,
    formState: { errors: e },
  } = useFormContext<TeacherFormValues>();
  return (
    <>
      <FormSection title="Personal details" description="Name, gender and date of birth." icon={<UserRound />}>
        <FormField id="t-fullName" label="Full name" required error={e.fullName?.message}>
          <Input id="t-fullName" autoComplete="off" aria-invalid={!!e.fullName} {...register("fullName")} />
        </FormField>
        <FormField id="t-fullNameBn" label="Name in Bangla" error={e.fullNameBn?.message}>
          <Input id="t-fullNameBn" autoComplete="off" {...register("fullNameBn")} />
        </FormField>
        <FormField id="t-gender" label="Gender" required error={e.gender?.message}>
          <select id="t-gender" className={selectClass} {...register("gender")}>
            {TEACHER_GENDERS.map((g) => (
              <option key={g} value={g}>
                {GENDER_TEXT[g]}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="t-dob" label="Date of birth" error={e.dateOfBirth?.message}>
          <Input id="t-dob" type="date" {...register("dateOfBirth")} />
        </FormField>
        <FormField id="t-nid" label="National ID" hint="10-17 digits. Admin only." error={e.nationalIdNo?.message}>
          <Input id="t-nid" inputMode="numeric" autoComplete="off" {...register("nationalIdNo")} />
        </FormField>
      </FormSection>

      <FormSection title="Professional details" description="Role, qualification and joining date." icon={<BriefcaseBusiness />}>
        <FormField id="t-designation" label="Designation" error={e.designation?.message}>
          <Input id="t-designation" {...register("designation")} />
        </FormField>
        <FormField id="t-qualification" label="Qualification" error={e.qualification?.message}>
          <Input id="t-qualification" {...register("qualification")} />
        </FormField>
        <FormField id="t-joining" label="Joining date" error={e.joiningDate?.message}>
          <Input id="t-joining" type="date" {...register("joiningDate")} />
        </FormField>
        <CheckCard
          title="Show on the public website"
          description="This teacher will be listed on the school's public pages."
          {...register("isPublic")}
        />
      </FormSection>

      <FormSection title="Contact and emergency" description="How to reach the teacher and who to call in an emergency." icon={<PhoneCall />}>
        <FormField id="t-phone" label="Phone" error={e.phone?.message}>
          <Input id="t-phone" inputMode="tel" {...register("phone")} />
        </FormField>
        <FormField id="t-email" label="Email" error={e.email?.message}>
          <Input id="t-email" type="email" autoComplete="off" {...register("email")} />
        </FormField>
        <FormField id="t-address" label="Address" className="sm:col-span-2" error={e.address?.message}>
          <Textarea id="t-address" rows={2} {...register("address")} />
        </FormField>
        <FormField id="t-emName" label="Emergency contact" error={e.emergencyContactName?.message}>
          <Input id="t-emName" {...register("emergencyContactName")} />
        </FormField>
        <FormField id="t-emPhone" label="Emergency phone" error={e.emergencyContactPhone?.message}>
          <Input id="t-emPhone" inputMode="tel" {...register("emergencyContactPhone")} />
        </FormField>
      </FormSection>
    </>
  );
}
