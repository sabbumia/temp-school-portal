import { z } from "zod";

/**
 * Small validators shared by forms (browser) and Server Actions (server), so the
 * same rule runs in both places (blueprint 10.5). No server-only imports here.
 */

export const PHONE_PATTERN = /^\+?[0-9][0-9\s-]{6,19}$/;
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a real calendar date written YYYY-MM-DD (rejects 2026-02-30). */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export const isoDate = (label: string) =>
  z.string().trim().refine(isValidIsoDate, `Enter a valid ${label}`);

export function blankToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/** Digits only, for comparing phone numbers written differently. */
export function phoneDigits(value: string): string {
  return value.replace(/\D/g, "");
}

/** Lower-case and collapse spaces, for comparing names and labels. */
export function normaliseText(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}
