import type { families, students } from "@/db/schema";
import { BLOOD_GROUPS, GENDERS, type UpdateStudentInput } from "./schemas";

type S = Partial<typeof students.$inferSelect>;
type F = Partial<typeof families.$inferSelect>;

const s = (v: string | null | undefined) => v ?? "";

/** Admin view only: turns a loaded student and family into the edit form's values (null becomes ""). */
export function toEditInitial(id: string, student: S, family: F): UpdateStudentInput {
  const gender = GENDERS.find((g) => g === student.gender) ?? "male";
  const blood = BLOOD_GROUPS.find((b) => b === student.bloodGroup) ?? "";
  return {
    id,
    fullName: s(student.fullName),
    fullNameBn: s(student.fullNameBn),
    gender,
    dateOfBirth: s(student.dateOfBirth),
    birthRegistrationNo: s(student.birthRegistrationNo),
    bloodGroup: blood,
    religion: s(student.religion),
    nationality: s(student.nationality),
    presentAddress: s(student.presentAddress),
    permanentAddress: s(student.permanentAddress),
    phone: s(student.phone),
    previousSchoolName: s(student.previousSchoolName),
    previousClass: s(student.previousClass),
    previousSchoolTcNo: s(student.previousSchoolTcNo),
    previousSchoolNotes: s(student.previousSchoolNotes),
    admissionDate: s(student.admissionDate),
    internalNotes: s(student.internalNotes),
    guardianAccessAcknowledged: !!student.guardianAccessAcknowledgedAt,
    guardian: {
      fatherName: s(family.fatherName),
      fatherOccupation: s(family.fatherOccupation),
      motherName: s(family.motherName),
      motherOccupation: s(family.motherOccupation),
      guardianName: s(family.guardianName),
      guardianRelationship: s(family.guardianRelationship),
      guardianPhone: s(family.guardianPhone),
      guardianAltPhone: s(family.guardianAltPhone),
      guardianOccupation: s(family.guardianOccupation),
      guardianAddress: s(family.guardianAddress),
      emergencyContactName: s(family.emergencyContactName),
      emergencyContactPhone: s(family.emergencyContactPhone),
      emergencyContactRelation: s(family.emergencyContactRelation),
      notes: s(family.notes),
    },
  };
}
