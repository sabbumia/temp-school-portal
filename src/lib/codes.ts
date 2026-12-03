/**
 * Formats for student IDs, admission numbers and employee IDs (blueprint 6.3,
 * for example STD-2026-0001). Pure functions so they can be unit-tested; the
 * gap-free counters themselves live in the database (see numbering.ts).
 */

export function padSequence(value: number, width = 4): string {
  return String(value).padStart(width, "0");
}

export function formatStudentCode(prefix: string, year: number, sequence: number): string {
  return `${prefix}-${year}-${padSequence(sequence)}`;
}

export function formatAdmissionNo(year: number, sequence: number): string {
  return `ADM-${year}-${padSequence(sequence)}`;
}

export function formatEmployeeId(prefix: string, sequence: number): string {
  return `${prefix}-${padSequence(sequence)}`;
}

/** The login name of a student or teacher is their ID, lower-cased (login is case-insensitive). */
export function usernameFromCode(code: string): string {
  return code.trim().toLowerCase();
}

/** Calendar year of a YYYY-MM-DD string. */
export function yearOf(date: string): number {
  return Number(date.slice(0, 4));
}
