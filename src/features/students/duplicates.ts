import { normaliseText, phoneDigits } from "@/lib/validators";
import { trigramSimilarity } from "@/lib/similarity";

/**
 * Duplicate rules for admission (blueprint 5.4 and 6.14).
 *  - HARD: the same birth registration number, or the same child (name + birth
 *    date) already in the same family. The database refuses these anyway.
 *  - SOFT: a similar name with the same birth date, or a similar name under the
 *    same guardian phone. The Admin sees the matches and confirms or cancels.
 * Pure functions: the queries only fetch candidates, the decision is made here.
 */

export const NAME_SIMILARITY_WITH_DOB = 0.5;
export const NAME_SIMILARITY_WITH_PHONE = 0.6;

export interface DuplicateProbe {
  fullName: string;
  dateOfBirth: string;
  guardianPhone: string;
  birthRegistrationNo: string;
  /** Set when the admission links to an existing family. */
  familyId?: string | null;
}

export interface ExistingStudent {
  id: string;
  studentCode: string;
  fullName: string;
  dateOfBirth: string;
  birthRegistrationNo: string | null;
  familyId: string;
  guardianPhone: string;
  guardianAltPhone: string | null;
  archived: boolean;
}

export type MatchKind = "birth_registration" | "same_family_child" | "name_and_birth_date" | "name_and_guardian_phone";

export interface DuplicateMatch {
  kind: MatchKind;
  severity: "hard" | "soft";
  studentId: string;
  studentCode: string;
  fullName: string;
  dateOfBirth: string;
  archived: boolean;
  similarity: number;
  reason: string;
}

export const MATCH_REASON: Record<MatchKind, string> = {
  birth_registration: "Same birth registration number",
  same_family_child: "Same name and birth date in the same family",
  name_and_birth_date: "Similar name and the same birth date",
  name_and_guardian_phone: "Similar name and the same guardian phone",
};

function samePhone(probe: string, existing: ExistingStudent): boolean {
  const p = phoneDigits(probe);
  if (p.length < 7) return false;
  return [existing.guardianPhone, existing.guardianAltPhone ?? ""].some((x) => {
    const d = phoneDigits(x);
    return d.length >= 7 && (d === p || d.endsWith(p) || p.endsWith(d));
  });
}

export function matchStudent(probe: DuplicateProbe, existing: ExistingStudent): DuplicateMatch | null {
  const similarity = trigramSimilarity(probe.fullName, existing.fullName);
  const base = {
    studentId: existing.id,
    studentCode: existing.studentCode,
    fullName: existing.fullName,
    dateOfBirth: existing.dateOfBirth,
    archived: existing.archived,
    similarity,
  };
  const make = (kind: MatchKind, severity: "hard" | "soft"): DuplicateMatch => ({
    ...base,
    kind,
    severity,
    reason: MATCH_REASON[kind],
  });

  if (probe.birthRegistrationNo && existing.birthRegistrationNo && probe.birthRegistrationNo === existing.birthRegistrationNo && !existing.archived) {
    return make("birth_registration", "hard");
  }
  const sameDob = probe.dateOfBirth === existing.dateOfBirth;
  if (
    probe.familyId &&
    probe.familyId === existing.familyId &&
    sameDob &&
    normaliseText(probe.fullName) === normaliseText(existing.fullName) &&
    !existing.archived
  ) {
    return make("same_family_child", "hard");
  }
  if (sameDob && similarity >= NAME_SIMILARITY_WITH_DOB) return make("name_and_birth_date", "soft");
  if (samePhone(probe.guardianPhone, existing) && similarity >= NAME_SIMILARITY_WITH_PHONE) {
    return make("name_and_guardian_phone", "soft");
  }
  return null;
}

export function findMatches(probe: DuplicateProbe, candidates: ExistingStudent[]): DuplicateMatch[] {
  const out: DuplicateMatch[] = [];
  for (const c of candidates) {
    const m = matchStudent(probe, c);
    if (m) out.push(m);
  }
  // Hard matches first, then the closest names.
  return out.sort((a, b) => (a.severity === b.severity ? b.similarity - a.similarity : a.severity === "hard" ? -1 : 1));
}
