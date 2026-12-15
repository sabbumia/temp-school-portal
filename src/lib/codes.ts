/**
 * Formats for student IDs, admission numbers and employee IDs (blueprint 6.3).
 * Pure functions so they can be unit-tested; the gap-free counters themselves
 * live in the database (see numbering.ts).
 *
 * Student ID: two-digit admission year + a per-year counter that starts at 101.
 *   First student admitted in 2026 -> 26101, the next -> 26102.
 *   The counter restarts every admission year, so 2027 begins again at 27101.
 *
 * Employee ID: a fixed leading 9 + one counter that starts at 101 and never
 *   restarts. First teacher -> 9101, the next -> 9102.
 *
 * Both are plain digits, and the ID doubles as the login name, so neither may
 * collide with the other. A student ID is at least 5 digits and an employee ID
 * at least 4 beginning with 9, so a clash would need over 8900 teachers.
 */

/** Counters in the database start at 1; the printed number starts here. */
export const CODE_SEQUENCE_START = 101;

/** Fixed first digit of every employee ID. */
export const EMPLOYEE_ID_LEADING_DIGIT = "9";

export function padSequence(value: number, width = 4): string {
  return String(value).padStart(width, "0");
}

/** 2026 -> "26". Keeps the leading zero for years such as 2007 -> "07". */
export function twoDigitYear(year: number): string {
  return String(year % 100).padStart(2, "0");
}

/** Counter value 1 -> 101, 2 -> 102, and so on. */
function counterFrom(sequence: number): number {
  return sequence + CODE_SEQUENCE_START - 1;
}

/** Student ID, for example 26101 for the first student admitted in 2026. */
export function formatStudentCode(year: number, sequence: number): string {
  return `${twoDigitYear(year)}${counterFrom(sequence)}`;
}

export function formatAdmissionNo(year: number, sequence: number): string {
  return `ADM-${year}-${padSequence(sequence)}`;
}

/** Employee ID, for example 9101 for the first teacher. */
export function formatEmployeeId(sequence: number): string {
  return `${EMPLOYEE_ID_LEADING_DIGIT}${counterFrom(sequence)}`;
}

/** The login name of a student or teacher is their ID, lower-cased (login is case-insensitive). */
export function usernameFromCode(code: string): string {
  return code.trim().toLowerCase();
}

/** Calendar year of a YYYY-MM-DD string. */
export function yearOf(date: string): number {
  return Number(date.slice(0, 4));
}
