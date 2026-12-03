import "server-only";
import { randomUUID } from "node:crypto";
import type { Tx } from "@/db/client";
import { families, studentEnrollments, studentHistory, students } from "@/db/schema";
import { AppError } from "@/lib/action-result";
import { usernameFromCode } from "@/lib/codes";
import { createAccounts, prepareCredentials } from "@/features/users/service";
import { familyColumns, mapStudentConflict, studentColumns } from "./admission";
import type { PreparedRow } from "./import-analyse";
import { assignRolls, numberRows } from "./import-numbering";

export interface ImportedStudent {
  id: string;
  line: number;
  fullName: string;
  studentCode: string;
  admissionNo: string;
  sectionId: string | null;
  rollNo: number | null;
  username: string | null;
  temporaryPassword: string | null;
}

/**
 * Applies already-validated rows in the caller's transaction. Any failure rolls
 * everything back, including the reserved numbers, so an import is all or nothing.
 */
export async function applyStudentImport(
  tx: Tx,
  rows: PreparedRow[],
  ctx: { actorId: string; currentSessionId: string | null; createLogins: boolean },
): Promise<ImportedStudent[]> {
  if (rows.length === 0) return [];
  try {
    const { codes, admissions } = await numberRows(tx, rows);
    const placed = await assignRolls(tx, rows);

    // One family per distinct guardian group: siblings in the file share it.
    const familyIds = new Map<string, string>();
    const familyValues: (ReturnType<typeof familyColumns> & { id: string })[] = [];
    for (const r of rows) {
      if (familyIds.has(r.familyKey)) continue;
      const id = randomUUID();
      familyIds.set(r.familyKey, id);
      familyValues.push({ id, ...familyColumns(r.input.guardian) });
    }
    await tx.insert(families).values(familyValues);

    const logins = new Map<number, { id: string; username: string; temporaryPassword: string }>();
    if (ctx.createLogins) {
      const credentials = await prepareCredentials("student", rows.length);
      const made = await createAccounts(
        tx,
        "student",
        ctx.actorId,
        rows.map((r, i) => ({
          name: r.input.fullName,
          username: usernameFromCode(codes.get(r.line)!),
          credential: credentials[i],
        })),
      );
      const byName = new Map(made.map((m) => [m.username, m]));
      for (const r of rows) {
        const account = byName.get(usernameFromCode(codes.get(r.line)!));
        if (account) logins.set(r.line, account);
      }
    }

    const ids = new Map(rows.map((r) => [r.line, randomUUID()]));
    await tx.insert(students).values(
      rows.map((r) => ({
        ...studentColumns(r.input),
        id: ids.get(r.line)!,
        studentCode: codes.get(r.line)!,
        admissionNo: admissions.get(r.line)!,
        familyId: familyIds.get(r.familyKey)!,
        userId: logins.get(r.line)?.id ?? null,
        status: "active",
        createdBy: ctx.actorId,
      })),
    );

    const placedRows = rows.filter((r) => placed.has(r.line));
    if (placedRows.length > 0) {
      await tx.insert(studentEnrollments).values(
        placedRows.map((r) => {
          const p = placed.get(r.line)!;
          return {
            studentId: ids.get(r.line)!,
            sessionId: p.sessionId,
            classId: p.classId,
            sectionId: p.sectionId,
            rollNo: p.rollNo,
            status: "active",
            enrolledOn: r.input.admissionDate,
          };
        }),
      );
    }
    await tx.insert(studentHistory).values(
      rows.map((r) => ({
        studentId: ids.get(r.line)!,
        eventType: "admission",
        eventDate: r.input.admissionDate,
        sessionId: ctx.currentSessionId,
        toSectionId: placed.get(r.line)?.sectionId ?? null,
        details: { admissionNo: admissions.get(r.line), studentCode: codes.get(r.line), imported: true },
        recordedBy: ctx.actorId,
      })),
    );

    return rows.map((r) => ({
      id: ids.get(r.line)!,
      line: r.line,
      fullName: r.input.fullName,
      studentCode: codes.get(r.line)!,
      admissionNo: admissions.get(r.line)!,
      sectionId: placed.get(r.line)?.sectionId ?? null,
      rollNo: placed.get(r.line)?.rollNo ?? null,
      username: logins.get(r.line)?.username ?? null,
      temporaryPassword: logins.get(r.line)?.temporaryPassword ?? null,
    }));
  } catch (error) {
    if (error instanceof AppError) throw error;
    return mapStudentConflict(error);
  }
}
