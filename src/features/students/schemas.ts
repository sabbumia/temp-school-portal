import { z } from "zod";
import { PHONE_PATTERN, isoDate } from "@/lib/validators";

/**
 * Student and guardian input rules. Imported by the browser forms AND the
 * Server Actions, so the same rule runs in both places (blueprint 10.5). Empty
 * optional fields are empty strings; the service turns them into null.
 */

export const GENDERS = ["male", "female", "other"] as const;
export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export const STUDENT_STATUSES = ["active", "inactive", "graduated", "transferred"] as const;
export type StudentStatus = (typeof STUDENT_STATUSES)[number];

export const GENDER_LABEL: Record<(typeof GENDERS)[number], string> = {
  male: "Male",
  female: "Female",
  other: "Other",
};

const text = (max: number) => z.string().trim().max(max, `At most ${max} characters`);
const phone = z.string().trim().regex(PHONE_PATTERN, "Enter a valid phone number");
const optionalPhone = z.union([z.literal(""), phone]);
const optionalUuid = z.union([z.literal(""), z.uuid()]);

export const guardianFields = z.object({
  fatherName: text(120),
  fatherOccupation: text(120),
  motherName: text(120),
  motherOccupation: text(120),
  guardianName: text(120),
  guardianRelationship: text(60),
  guardianPhone: phone,
  guardianAltPhone: optionalPhone,
  guardianOccupation: text(120),
  guardianAddress: text(300),
  emergencyContactName: text(120),
  emergencyContactPhone: phone,
  emergencyContactRelation: text(60),
  notes: text(500),
});
export type GuardianInput = z.infer<typeof guardianFields>;

function needsOneGuardian(g: GuardianInput, ctx: z.RefinementCtx, path: (string | number)[]) {
  if (!g.fatherName && !g.motherName && !g.guardianName) {
    ctx.addIssue({
      code: "custom",
      path: [...path, "fatherName"],
      message: "Enter at least one of father, mother or guardian name",
    });
  }
  if (g.guardianName && !g.guardianRelationship) {
    ctx.addIssue({
      code: "custom",
      path: [...path, "guardianRelationship"],
      message: "Say how the guardian is related to the student",
    });
  }
}

export const studentCoreFields = z.object({
  fullName: z.string().trim().min(2, "Enter the full name").max(120),
  fullNameBn: text(120),
  gender: z.enum(GENDERS, { message: "Choose a gender" }),
  dateOfBirth: isoDate("date of birth"),
  birthRegistrationNo: z.union([
    z.literal(""),
    z.string().trim().regex(/^[0-9]{10,20}$/, "Birth registration number is 10-20 digits"),
  ]),
  bloodGroup: z.union([z.literal(""), z.enum(BLOOD_GROUPS)]),
  religion: text(40),
  nationality: text(60),
  presentAddress: text(300),
  permanentAddress: text(300),
  phone: optionalPhone,
  previousSchoolName: text(160),
  previousClass: text(60),
  previousSchoolTcNo: text(60),
  previousSchoolNotes: text(500),
  admissionDate: isoDate("admission date"),
  internalNotes: text(1000),
  guardianAccessAcknowledged: z.boolean(),
});

export const admitStudentSchema = studentCoreFields
  .extend({
    familyMode: z.enum(["new", "existing"]),
    familyId: optionalUuid,
    guardian: guardianFields,
    sectionId: optionalUuid,
    createLogin: z.boolean(),
    confirmDuplicates: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.familyMode === "existing") {
      if (!v.familyId) ctx.addIssue({ code: "custom", path: ["familyId"], message: "Choose the family to link" });
    } else {
      needsOneGuardian(v.guardian, ctx, ["guardian"]);
    }
  });
export type AdmitStudentInput = z.infer<typeof admitStudentSchema>;

export const updateStudentSchema = studentCoreFields
  .extend({
    id: z.uuid(),
    guardian: guardianFields,
  })
  .superRefine((v, ctx) => needsOneGuardian(v.guardian, ctx, ["guardian"]));
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;

/** What a teacher with the optional students.update permission may change. */
export const updateContactSchema = z.object({
  id: z.uuid(),
  phone: optionalPhone,
  presentAddress: text(300),
  permanentAddress: text(300),
  bloodGroup: z.union([z.literal(""), z.enum(BLOOD_GROUPS)]),
});
export type UpdateContactInput = z.infer<typeof updateContactSchema>;

export const reasonField = z.string().trim().min(5, "Give a reason (at least 5 characters)").max(500);

export const changeStatusSchema = z.object({
  id: z.uuid(),
  status: z.enum(STUDENT_STATUSES),
  effectiveDate: isoDate("date"),
  reason: reasonField,
});

export const studentIdWithReason = z.object({ id: z.uuid(), reason: reasonField });

export const setSectionSchema = z.object({
  id: z.uuid(),
  sectionId: z.uuid(),
});

export const searchFamilySchema = z.object({
  phone: z.string().trim().min(5, "Type at least 5 digits").max(20),
});

export const EMPTY_GUARDIAN: GuardianInput = {
  fatherName: "",
  fatherOccupation: "",
  motherName: "",
  motherOccupation: "",
  guardianName: "",
  guardianRelationship: "",
  guardianPhone: "",
  guardianAltPhone: "",
  guardianOccupation: "",
  guardianAddress: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  emergencyContactRelation: "",
  notes: "",
};

/** Upload limits shared by the form (early feedback) and the server (the real check). */
export const PHOTO_MAX_BYTES = 4 * 1024 * 1024;
