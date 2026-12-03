import { normaliseImportDate, toCsvLine } from "@/lib/csv";
import { phoneDigits, normaliseText } from "@/lib/validators";
import { EMPTY_GUARDIAN, admitStudentSchema, type AdmitStudentInput } from "./schemas";

/**
 * Pure part of the student CSV import (blueprint 5.2): column names, mapping a
 * CSV record to the same input the admission form uses, and validating it with
 * the SAME schema. Nothing here touches the database, so it is unit-tested.
 */

export const STUDENT_IMPORT_COLUMNS = [
  "full_name",
  "full_name_bn",
  "gender",
  "date_of_birth",
  "birth_registration_no",
  "blood_group",
  "religion",
  "present_address",
  "permanent_address",
  "phone",
  "admission_date",
  "class",
  "section",
  "father_name",
  "mother_name",
  "guardian_name",
  "guardian_relationship",
  "guardian_phone",
  "guardian_alt_phone",
  "emergency_contact_name",
  "emergency_contact_phone",
] as const;

export const STUDENT_IMPORT_REQUIRED = ["full_name", "gender", "date_of_birth", "guardian_phone"] as const;

const SAMPLE_ROW = [
  "Rahim Uddin",
  "",
  "male",
  "2015-03-21",
  "",
  "B+",
  "Islam",
  "House 4, Road 2, Mirpur",
  "",
  "",
  "",
  "Class 5",
  "A",
  "Abdul Karim",
  "Hasina Begum",
  "",
  "",
  "01712345678",
  "",
  "Abdul Karim",
  "",
];

export function studentImportTemplate(): string {
  return `${toCsvLine([...STUDENT_IMPORT_COLUMNS])}\r\n${toCsvLine(SAMPLE_ROW)}\r\n`;
}

export interface MappedStudentRow {
  line: number;
  input: AdmitStudentInput | null;
  /** Class and section as typed in the file (resolved against the database later). */
  classLabel: string;
  sectionLabel: string;
  errors: string[];
  /** Rows with the same key become siblings in one family. */
  familyKey: string;
}

function parseGender(value: string): string {
  const v = value.trim().toLowerCase();
  if (v === "m" || v === "boy") return "male";
  if (v === "f" || v === "girl") return "female";
  return v;
}

const FIELD_LABEL: Record<string, string> = {
  fullName: "full_name",
  gender: "gender",
  dateOfBirth: "date_of_birth",
  birthRegistrationNo: "birth_registration_no",
  bloodGroup: "blood_group",
  admissionDate: "admission_date",
  phone: "phone",
  fatherName: "father_name",
  motherName: "mother_name",
  guardianName: "guardian_name",
  guardianRelationship: "guardian_relationship",
  guardianPhone: "guardian_phone",
  guardianAltPhone: "guardian_alt_phone",
  emergencyContactPhone: "emergency_contact_phone",
};

/** Missing required columns, checked once for the whole file before any row. */
export function missingColumns(headers: string[]): string[] {
  return STUDENT_IMPORT_REQUIRED.filter((c) => !headers.includes(c));
}

export function mapStudentRow(line: number, v: Record<string, string>, today: string): MappedStudentRow {
  const errors: string[] = [];
  const date = (column: string, fallback?: string): string => {
    const raw = v[column] ?? "";
    if (!raw) return fallback ?? "";
    const normal = normaliseImportDate(raw);
    if (!normal) errors.push(`${column}: "${raw}" is not a valid date (use 2015-03-21 or 21/03/2015)`);
    return normal ?? "";
  };

  const dateOfBirth = date("date_of_birth");
  const admissionDate = date("admission_date", today);
  const guardianPhone = v.guardian_phone ?? "";

  const candidate = {
    fullName: v.full_name ?? "",
    fullNameBn: v.full_name_bn ?? "",
    gender: parseGender(v.gender ?? ""),
    dateOfBirth,
    birthRegistrationNo: (v.birth_registration_no ?? "").replace(/\s+/g, ""),
    bloodGroup: (v.blood_group ?? "").toUpperCase(),
    religion: v.religion ?? "",
    nationality: "Bangladeshi",
    presentAddress: v.present_address ?? "",
    permanentAddress: v.permanent_address ?? "",
    phone: v.phone ?? "",
    previousSchoolName: "",
    previousClass: "",
    previousSchoolTcNo: "",
    previousSchoolNotes: "",
    admissionDate,
    internalNotes: "",
    guardianAccessAcknowledged: false,
    familyMode: "new" as const,
    familyId: "",
    guardian: {
      ...EMPTY_GUARDIAN,
      fatherName: v.father_name ?? "",
      motherName: v.mother_name ?? "",
      guardianName: v.guardian_name ?? "",
      guardianRelationship: v.guardian_relationship ?? "",
      guardianPhone,
      guardianAltPhone: v.guardian_alt_phone ?? "",
      emergencyContactName: v.emergency_contact_name ?? "",
      // A missing emergency phone falls back to the guardian phone.
      emergencyContactPhone: v.emergency_contact_phone || guardianPhone,
    },
    sectionId: "",
    createLogin: false,
    confirmDuplicates: true,
  };

  const parsed = admitStudentSchema.safeParse(candidate);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const last = String(issue.path[issue.path.length - 1] ?? "");
      const label = FIELD_LABEL[last] ?? last;
      const message = `${label ? `${label}: ` : ""}${issue.message}`;
      if (!errors.includes(message)) errors.push(message);
    }
  }

  // The last 10 digits, so 01712345678 and +8801712345678 are the same guardian.
  const familyKey = [
    phoneDigits(guardianPhone).slice(-10),
    normaliseText(v.father_name ?? ""),
    normaliseText(v.mother_name ?? ""),
    normaliseText(v.guardian_name ?? ""),
  ].join("|");

  return {
    line,
    input: errors.length === 0 && parsed.success ? parsed.data : null,
    classLabel: (v.class ?? "").trim(),
    sectionLabel: (v.section ?? "").trim(),
    errors,
    familyKey,
  };
}
