import { z } from "zod";
import { PHONE_PATTERN, isoDate } from "@/lib/validators";

/** Teacher input rules, shared by the browser forms and the Server Actions. */

export const TEACHER_GENDERS = ["male", "female", "other"] as const;
export const EMPLOYMENT_STATUSES = ["active", "on_leave", "resigned", "terminated", "retired"] as const;
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export const EMPLOYMENT_LABEL: Record<EmploymentStatus, string> = {
  active: "Active",
  on_leave: "On leave",
  resigned: "Resigned",
  terminated: "Terminated",
  retired: "Retired",
};

/** Statuses that end the person's employment: the login is suspended. */
export const LEAVING_STATUSES: readonly EmploymentStatus[] = ["resigned", "terminated", "retired"];

const text = (max: number) => z.string().trim().max(max, `At most ${max} characters`);
const optionalPhone = z.union([z.literal(""), z.string().trim().regex(PHONE_PATTERN, "Enter a valid phone number")]);
const optionalDate = (label: string) => z.union([z.literal(""), isoDate(label)]);

export const teacherFields = z.object({
  fullName: z.string().trim().min(2, "Enter the full name").max(120),
  fullNameBn: text(120),
  gender: z.enum(TEACHER_GENDERS, { message: "Choose a gender" }),
  dateOfBirth: optionalDate("date of birth"),
  phone: optionalPhone,
  email: z.union([z.literal(""), z.email("Enter a valid email")]),
  address: text(300),
  nationalIdNo: z.union([
    z.literal(""),
    z.string().trim().regex(/^[0-9]{10,17}$/, "National ID is 10-17 digits"),
  ]),
  qualification: text(200),
  designation: text(120),
  joiningDate: optionalDate("joining date"),
  emergencyContactName: text(120),
  emergencyContactPhone: optionalPhone,
  isPublic: z.boolean(),
});

export const createTeacherSchema = teacherFields.extend({
  createLogin: z.boolean(),
});
export type CreateTeacherInput = z.infer<typeof createTeacherSchema>;

export const updateTeacherSchema = teacherFields.extend({ id: z.uuid() });
export type UpdateTeacherInput = z.infer<typeof updateTeacherSchema>;

export const teacherStatusSchema = z
  .object({
    id: z.uuid(),
    status: z.enum(EMPLOYMENT_STATUSES),
    leavingDate: optionalDate("leaving date"),
    reason: z.string().trim().min(5, "Give a reason (at least 5 characters)").max(500),
  })
  .superRefine((v, ctx) => {
    if (LEAVING_STATUSES.includes(v.status) && !v.leavingDate) {
      ctx.addIssue({ code: "custom", path: ["leavingDate"], message: "Enter the leaving date" });
    }
  });

export const teacherIdWithReason = z.object({
  id: z.uuid(),
  reason: z.string().trim().min(5, "Give a reason (at least 5 characters)").max(500),
});

const money = z
  .string()
  .trim()
  .regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter an amount such as 25000 or 25000.50");

export const salarySchema = z.object({
  teacherId: z.uuid(),
  effectiveFrom: isoDate("effective date"),
  basicAmount: money,
  allowances: money,
  deductions: money,
  notes: text(300),
});
export type SalaryInput = z.infer<typeof salarySchema>;

export const EMPTY_TEACHER = {
  fullName: "",
  fullNameBn: "",
  gender: "male" as (typeof TEACHER_GENDERS)[number],
  dateOfBirth: "",
  phone: "",
  email: "",
  address: "",
  nationalIdNo: "",
  qualification: "",
  designation: "",
  joiningDate: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  isPublic: false,
};
