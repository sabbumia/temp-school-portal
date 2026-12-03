import "server-only";
import type { DbOrTx } from "@/db/client";
import { AppError } from "@/lib/action-result";
import { CsvError, parseCsv } from "@/lib/csv";
import { normaliseText, phoneDigits } from "@/lib/validators";
import { findMatches, type ExistingStudent } from "./duplicates";
import { loadSectionLookup } from "./import-sections";
import { mapStudentRow, missingColumns } from "./import-rows";
import { allDuplicateCandidates } from "./queries";
import type { AdmitStudentInput } from "./schemas";

/**
 * Dry run of the student import (blueprint 5.2, 10.5). Read-only: it never
 * reserves a number, so checking a file cannot burn student IDs. The same
 * function runs again inside the confirming transaction.
 */

export interface RowReport {
  line: number;
  name: string;
  status: "ok" | "warning" | "error";
  messages: string[];
  placement: string;
}

export interface PreparedRow {
  line: number;
  input: AdmitStudentInput;
  sectionId: string | null;
  familyKey: string;
}

export interface ImportAnalysis {
  reports: RowReport[];
  ready: PreparedRow[];
  counts: { total: number; ok: number; warning: number; error: number; families: number };
}

const DUPLICATE_PREFIX = "Possible duplicate";

function parseOrThrow(csvText: string) {
  try {
    const parsed = parseCsv(csvText);
    const missing = missingColumns(parsed.headers);
    if (missing.length > 0) {
      const message = `Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}. Download the template to see every column.`;
      throw new AppError("VALIDATION", message, { file: [message] });
    }
    return parsed;
  } catch (error) {
    if (error instanceof CsvError) throw new AppError("VALIDATION", error.message, { file: [error.message] });
    throw error;
  }
}

export async function analyseStudentImport(
  tx: DbOrTx,
  csvText: string,
  opts: { today: string; sessionId: string | null; includeWarnings: boolean },
): Promise<ImportAnalysis> {
  const parsed = parseOrThrow(csvText);
  const lookup = await loadSectionLookup(tx, opts.sessionId);
  const known = await allDuplicateCandidates(tx);
  const inFile: ExistingStudent[] = [];
  const childKeys = new Set<string>();
  const familyKeys = new Set<string>();
  const reports: RowReport[] = [];
  const ready: PreparedRow[] = [];

  for (const row of parsed.rows) {
    const mapped = mapStudentRow(row.line, row.values, opts.today);
    const messages = [...mapped.errors];
    let sectionId: string | null = null;
    let placement = "Not placed";

    if (mapped.classLabel || mapped.sectionLabel) {
      const label = `${mapped.classLabel} ${mapped.sectionLabel}`.trim();
      const section = opts.sessionId ? lookup.find(mapped.classLabel, mapped.sectionLabel) : undefined;
      if (!opts.sessionId) messages.push("There is no current session, so a class and section cannot be used");
      else if (!section) messages.push(`class/section: "${label}" was not found in the current session`);
      else {
        sectionId = section.id;
        placement = `${section.className} ${section.name}`;
      }
    }

    if (mapped.input) {
      const input = mapped.input;
      const probe = {
        fullName: input.fullName,
        dateOfBirth: input.dateOfBirth,
        guardianPhone: input.guardian.guardianPhone,
        birthRegistrationNo: input.birthRegistrationNo,
        familyId: null,
      };
      const tail = phoneDigits(probe.guardianPhone).slice(-7);
      // Cheap pre-filter so a 500-row file is not compared against every student.
      const pool = [...known, ...inFile].filter(
        (c) =>
          c.dateOfBirth === probe.dateOfBirth ||
          (probe.birthRegistrationNo !== "" && c.birthRegistrationNo === probe.birthRegistrationNo) ||
          (tail.length === 7 && phoneDigits(c.guardianPhone).endsWith(tail)),
      );
      for (const m of findMatches(probe, pool)) {
        const where = m.studentId.startsWith("line:") ? `line ${m.studentId.slice(5)} of this file` : `${m.fullName} (${m.studentCode})`;
        messages.push(m.severity === "hard" ? `${m.reason}: ${where}` : `${DUPLICATE_PREFIX}: ${m.reason.toLowerCase()}: ${where}`);
      }
      const childKey = `${mapped.familyKey}|${normaliseText(input.fullName)}|${input.dateOfBirth}`;
      if (childKeys.has(childKey)) messages.push("The same child appears twice in this file");
      childKeys.add(childKey);
    }

    const blocking = messages.some((m) => !m.startsWith(DUPLICATE_PREFIX)) || !mapped.input;
    const warning = !blocking && messages.length > 0;
    let status: RowReport["status"] = blocking ? "error" : warning ? "warning" : "ok";

    if (mapped.input && status !== "error" && (status === "ok" || opts.includeWarnings)) {
      const left = sectionId ? (lookup.free.get(sectionId) ?? Infinity) : Infinity;
      if (left <= 0) {
        messages.push(`${placement} is full`);
        status = "error";
      } else {
        if (sectionId) lookup.free.set(sectionId, left - 1);
        ready.push({ line: row.line, input: mapped.input, sectionId, familyKey: mapped.familyKey });
        familyKeys.add(mapped.familyKey);
        inFile.push({
          id: `line:${row.line}`,
          studentCode: `line ${row.line}`,
          fullName: mapped.input.fullName,
          dateOfBirth: mapped.input.dateOfBirth,
          birthRegistrationNo: mapped.input.birthRegistrationNo || null,
          familyId: mapped.familyKey,
          guardianPhone: mapped.input.guardian.guardianPhone,
          guardianAltPhone: null,
          archived: false,
        });
      }
    }
    reports.push({ line: row.line, name: mapped.input?.fullName ?? row.values.full_name ?? "", status, messages, placement });
  }

  const count = (s: RowReport["status"]) => reports.filter((r) => r.status === s).length;
  return {
    reports,
    ready,
    counts: { total: reports.length, ok: count("ok"), warning: count("warning"), error: count("error"), families: familyKeys.size },
  };
}
