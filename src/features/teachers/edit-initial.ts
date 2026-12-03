import type { teachers } from "@/db/schema";
import { TEACHER_GENDERS, type UpdateTeacherInput } from "./schemas";

const s = (v: string | null | undefined) => v ?? "";

/** Admin view only: turns a loaded teacher into the edit form's values (null becomes ""). */
export function toTeacherEditInitial(id: string, t: Partial<typeof teachers.$inferSelect>): UpdateTeacherInput {
  return {
    id,
    fullName: s(t.fullName),
    fullNameBn: s(t.fullNameBn),
    gender: TEACHER_GENDERS.find((g) => g === t.gender) ?? "male",
    dateOfBirth: s(t.dateOfBirth),
    phone: s(t.phone),
    email: s(t.email),
    address: s(t.address),
    nationalIdNo: s(t.nationalIdNo),
    qualification: s(t.qualification),
    designation: s(t.designation),
    joiningDate: s(t.joiningDate),
    emergencyContactName: s(t.emergencyContactName),
    emergencyContactPhone: s(t.emergencyContactPhone),
    isPublic: !!t.isPublic,
  };
}
