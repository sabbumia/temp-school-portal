import "server-only";
import { inArray, sql } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { sections } from "@/db/schema";
import { AppError } from "@/lib/action-result";
import { formatAdmissionNo, formatStudentCode, yearOf } from "@/lib/codes";
import { reserveSequence } from "@/lib/numbering";
import { getSettingTx } from "@/lib/settings";
import type { PreparedRow } from "./import-analyse";

/**
 * Student code and admission number per row, from the gap-free counters: one
 * reservation per admission year. Runs inside the confirming transaction only.
 */
export async function numberRows(tx: Tx, rows: PreparedRow[]) {
  const prefix = await getSettingTx(tx, "student.code_prefix");
  const years = [...new Set(rows.map((r) => yearOf(r.input.admissionDate)))].sort();
  const codes = new Map<number, string>();
  const admissions = new Map<number, string>();
  for (const year of years) {
    const inYear = rows.filter((r) => yearOf(r.input.admissionDate) === year);
    const codeSeq = await reserveSequence(tx, `student_code:${year}`, inYear.length);
    const admSeq = await reserveSequence(tx, `admission_no:${year}`, inYear.length);
    inYear.forEach((r, i) => {
      codes.set(r.line, formatStudentCode(prefix, year, codeSeq[i]));
      admissions.set(r.line, formatAdmissionNo(year, admSeq[i]));
    });
  }
  return { codes, admissions };
}

export interface Placement {
  classId: string;
  sessionId: string;
  sectionId: string;
  rollNo: number;
}

/**
 * Rolls continue after each section's current highest roll. Advisory locks are
 * taken in a fixed (sorted) order so two imports cannot deadlock, and capacity
 * is re-checked here because the dry run may be minutes old.
 */
export async function assignRolls(tx: Tx, rows: PreparedRow[]): Promise<Map<number, Placement>> {
  const sectionIds = [...new Set(rows.map((r) => r.sectionId).filter((x): x is string => !!x))].sort();
  for (const id of sectionIds) await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"section:" + id}))`);

  const info = new Map<string, { classId: string; sessionId: string; next: number; free: number }>();
  if (sectionIds.length > 0) {
    const stats = await tx
      .select({
        id: sections.id,
        classId: sections.classId,
        sessionId: sections.sessionId,
        capacity: sections.capacity,
        n: sql<number>`(select count(*) from student_enrollments e where e.section_id = ${sections.id} and e.status = 'active')::int`,
        maxRoll: sql<number>`(select coalesce(max(e.roll_no), 0) from student_enrollments e where e.section_id = ${sections.id})::int`,
      })
      .from(sections)
      .where(inArray(sections.id, sectionIds));
    for (const s of stats) {
      info.set(s.id, {
        classId: s.classId,
        sessionId: s.sessionId,
        next: s.maxRoll + 1,
        free: s.capacity === null ? Infinity : s.capacity - s.n,
      });
    }
  }

  const placed = new Map<number, Placement>();
  for (const r of rows) {
    if (!r.sectionId) continue;
    const s = info.get(r.sectionId);
    if (!s) throw new AppError("NOT_FOUND", `Line ${r.line}: the section no longer exists.`);
    if (s.free <= 0) throw new AppError("INVALID_STATE", `Line ${r.line}: the section filled up while importing.`);
    placed.set(r.line, { classId: s.classId, sessionId: s.sessionId, sectionId: r.sectionId, rollNo: s.next });
    s.next += 1;
    s.free -= 1;
  }
  return placed;
}
