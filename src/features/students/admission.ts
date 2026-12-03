import "server-only";
import { eq, sql } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { families, sections, studentEnrollments, studentHistory, students } from "@/db/schema";
import { AppError } from "@/lib/action-result";
import type { AuditContext } from "@/lib/audit";
import { formatAdmissionNo, formatStudentCode, usernameFromCode, yearOf } from "@/lib/codes";
import { uniqueViolation } from "@/lib/db-errors";
import { reserveSequence } from "@/lib/numbering";
import { getSettingTx } from "@/lib/settings";
import { blankToNull } from "@/lib/validators";
import { storeUpload } from "@/features/files/service";
import { createAccount, type PreparedCredential } from "@/features/users/service";
import { findMatches, type DuplicateMatch } from "./duplicates";
import { duplicateCandidates } from "./queries";
import type { AdmitStudentInput, GuardianInput } from "./schemas";

/** Maps guardian form input to family columns (blank strings become null). */
export function familyColumns(g: GuardianInput) {
  return {
    fatherName: blankToNull(g.fatherName),
    fatherOccupation: blankToNull(g.fatherOccupation),
    motherName: blankToNull(g.motherName),
    motherOccupation: blankToNull(g.motherOccupation),
    guardianName: blankToNull(g.guardianName),
    guardianRelationship: blankToNull(g.guardianRelationship),
    guardianPhone: g.guardianPhone.trim(),
    guardianAltPhone: blankToNull(g.guardianAltPhone),
    guardianOccupation: blankToNull(g.guardianOccupation),
    guardianAddress: blankToNull(g.guardianAddress),
    emergencyContactName: blankToNull(g.emergencyContactName),
    emergencyContactPhone: g.emergencyContactPhone.trim(),
    emergencyContactRelation: blankToNull(g.emergencyContactRelation),
    notes: blankToNull(g.notes),
  };
}

/** Student columns shared by admission and edit. */
export function studentColumns(v: Omit<AdmitStudentInput, "familyMode" | "familyId" | "guardian" | "sectionId" | "createLogin" | "confirmDuplicates">) {
  return {
    fullName: v.fullName.trim().replace(/\s+/g, " "),
    fullNameBn: blankToNull(v.fullNameBn),
    gender: v.gender,
    dateOfBirth: v.dateOfBirth,
    birthRegistrationNo: blankToNull(v.birthRegistrationNo),
    bloodGroup: blankToNull(v.bloodGroup),
    religion: blankToNull(v.religion),
    nationality: blankToNull(v.nationality),
    presentAddress: blankToNull(v.presentAddress),
    permanentAddress: blankToNull(v.permanentAddress),
    phone: blankToNull(v.phone),
    previousSchoolName: blankToNull(v.previousSchoolName),
    previousClass: blankToNull(v.previousClass),
    previousSchoolTcNo: blankToNull(v.previousSchoolTcNo),
    previousSchoolNotes: blankToNull(v.previousSchoolNotes),
    admissionDate: v.admissionDate,
    internalNotes: blankToNull(v.internalNotes),
  };
}

/** Maps a database unique violation to the field the Admin can fix. */
export function mapStudentConflict(error: unknown): never {
  const name = uniqueViolation(error)?.constraint;
  if (name === "students_birth_reg_unique") {
    throw new AppError("CONFLICT", "Another active student has this birth registration number.", {
      birthRegistrationNo: ["Another active student has this number."],
    });
  }
  if (name === "students_family_name_dob_unique") {
    throw new AppError("CONFLICT", "This child is already recorded in that family.", {
      fullName: ["This child is already recorded in that family."],
    });
  }
  if (name === "student_enrollments_section_roll_unique") {
    throw new AppError("CONFLICT", "That roll number was just taken. Please try again.");
  }
  throw error;
}

/**
 * Puts a student into a section of the CURRENT session with the next roll
 * number. A per-section advisory lock keeps two simultaneous admissions from
 * getting the same roll. Over-capacity is refused, not silently allowed.
 */
export async function placeInSection(
  tx: Tx,
  studentId: string,
  sectionId: string,
  enrolledOn: string,
): Promise<{ classId: string; sectionId: string; rollNo: number }> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"section:" + sectionId}))`);
  const [section] = await tx
    .select({ id: sections.id, classId: sections.classId, sessionId: sections.sessionId, capacity: sections.capacity })
    .from(sections)
    .where(eq(sections.id, sectionId))
    .limit(1);
  if (!section) throw new AppError("NOT_FOUND", "That section does not exist.", { sectionId: ["Choose a section."] });

  const [stats] = await tx
    .select({
      n: sql<number>`count(*) filter (where ${studentEnrollments.status} = 'active')::int`,
      maxRoll: sql<number>`coalesce(max(${studentEnrollments.rollNo}), 0)::int`,
    })
    .from(studentEnrollments)
    .where(eq(studentEnrollments.sectionId, sectionId));
  if (section.capacity !== null && stats.n >= section.capacity) {
    throw new AppError("INVALID_STATE", `That section is full (${section.capacity} students).`, {
      sectionId: ["That section is full."],
    });
  }
  const rollNo = stats.maxRoll + 1;
  await tx.insert(studentEnrollments).values({
    studentId,
    sessionId: section.sessionId,
    classId: section.classId,
    sectionId,
    rollNo,
    status: "active",
    enrolledOn,
  });
  return { classId: section.classId, sectionId, rollNo };
}

export type AdmitOutcome =
  | { status: "duplicates"; matches: DuplicateMatch[] }
  | {
      status: "admitted";
      student: { id: string; studentCode: string; admissionNo: string; fullName: string };
      familyId: string;
      familyCreated: boolean;
      sectionId: string | null;
      rollNo: number | null;
      login: { username: string; temporaryPassword: string } | null;
    };

export interface AdmitContext {
  actorId: string;
  auditContext: AuditContext;
  currentSessionId: string | null;
  photo: { bytes: Uint8Array; name: string } | null;
  credential?: PreparedCredential;
}

/**
 * Admission in ONE transaction (blueprint 6.3): duplicate check, family (new or
 * linked), student code + admission number from the gap-free counters, optional
 * login, section placement, history row, optional photo. Any failure rolls all
 * of it back, including the reserved numbers.
 * Without `confirmDuplicates`, soft matches are returned instead of saving.
 */
export async function admitStudent(tx: Tx, input: AdmitStudentInput, ctx: AdmitContext): Promise<AdmitOutcome> {
  const core = studentColumns(input);

  let existingFamilyPhone = input.guardian.guardianPhone;
  if (input.familyMode === "existing") {
    const [fam] = await tx
      .select({ guardianPhone: families.guardianPhone })
      .from(families)
      .where(eq(families.id, input.familyId))
      .limit(1);
    if (!fam) throw new AppError("NOT_FOUND", "That family no longer exists.", { familyId: ["Choose the family again."] });
    existingFamilyPhone = fam.guardianPhone;
  }

  const candidates = await duplicateCandidates(tx, {
    fullName: core.fullName,
    dateOfBirth: core.dateOfBirth,
    guardianPhone: existingFamilyPhone,
    birthRegistrationNo: core.birthRegistrationNo ?? "",
    familyId: input.familyMode === "existing" ? input.familyId : null,
  });
  const matches = findMatches(
    {
      fullName: core.fullName,
      dateOfBirth: core.dateOfBirth,
      guardianPhone: existingFamilyPhone,
      birthRegistrationNo: core.birthRegistrationNo ?? "",
      familyId: input.familyMode === "existing" ? input.familyId : null,
    },
    candidates,
  );
  const hard = matches.find((m) => m.severity === "hard");
  if (hard) {
    throw new AppError("CONFLICT", `${hard.reason}: ${hard.fullName} (${hard.studentCode}).`, {
      [hard.kind === "birth_registration" ? "birthRegistrationNo" : "fullName"]: [hard.reason],
    });
  }
  if (matches.length > 0 && !input.confirmDuplicates) return { status: "duplicates", matches };

  if (input.sectionId) {
    const [sec] = await tx
      .select({ sessionId: sections.sessionId })
      .from(sections)
      .where(eq(sections.id, input.sectionId))
      .limit(1);
    if (!sec || sec.sessionId !== ctx.currentSessionId) {
      throw new AppError("VALIDATION", "Choose a section of the current academic session.", {
        sectionId: ["Choose a section of the current session."],
      });
    }
  }

  try {
    let familyId = input.familyId;
    let familyCreated = false;
    if (input.familyMode === "new") {
      const [fam] = await tx.insert(families).values(familyColumns(input.guardian)).returning({ id: families.id });
      familyId = fam.id;
      familyCreated = true;
    }

    const year = yearOf(core.admissionDate);
    const prefix = await getSettingTx(tx, "student.code_prefix");
    const [codeSeq] = await reserveSequence(tx, `student_code:${year}`, 1);
    const [admSeq] = await reserveSequence(tx, `admission_no:${year}`, 1);
    const studentCode = formatStudentCode(prefix, year, codeSeq);
    const admissionNo = formatAdmissionNo(year, admSeq);

    let userId: string | null = null;
    let login: { username: string; temporaryPassword: string } | null = null;
    if (input.createLogin) {
      const account = await createAccount(tx, {
        name: core.fullName,
        username: usernameFromCode(studentCode),
        role: "student",
        createdBy: ctx.actorId,
        credential: ctx.credential,
      });
      userId = account.id;
      login = { username: account.username, temporaryPassword: account.temporaryPassword };
    }

    const [row] = await tx
      .insert(students)
      .values({
        ...core,
        studentCode,
        admissionNo,
        familyId,
        userId,
        status: "active",
        guardianAccessAcknowledgedAt: input.guardianAccessAcknowledged ? new Date() : null,
        createdBy: ctx.actorId,
      })
      .returning({ id: students.id });

    let placed: { sectionId: string; rollNo: number } | null = null;
    if (input.sectionId) placed = await placeInSection(tx, row.id, input.sectionId, core.admissionDate);

    await tx.insert(studentHistory).values({
      studentId: row.id,
      eventType: "admission",
      eventDate: core.admissionDate,
      sessionId: ctx.currentSessionId,
      toSectionId: placed?.sectionId ?? null,
      details: { admissionNo, studentCode, duplicateWarningsConfirmed: matches.length },
      recordedBy: ctx.actorId,
    });

    if (ctx.photo) {
      const file = await storeUpload(tx, ctx.auditContext, {
        bytes: ctx.photo.bytes,
        originalName: ctx.photo.name,
        purpose: "student_photo",
        entityType: "student",
        entityId: row.id,
      });
      await tx.update(students).set({ photoFileId: file.id }).where(eq(students.id, row.id));
    }

    return {
      status: "admitted",
      student: { id: row.id, studentCode, admissionNo, fullName: core.fullName },
      familyId,
      familyCreated,
      sectionId: placed?.sectionId ?? null,
      rollNo: placed?.rollNo ?? null,
      login,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    return mapStudentConflict(error);
  }
}
