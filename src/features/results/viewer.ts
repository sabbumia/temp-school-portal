import type { ResultSet, SubjectStat } from "./types";

/**
 * The scope decides which rows leave the server:
 *  - admin: every student of the exam class, published or not.
 *  - teacher: only sections where they are the class teacher.
 *  - student: only their own row, and only once the results are published.
 */
export type Viewer =
  | { role: "admin" }
  | { role: "teacher"; teacherId: string }
  | { role: "student"; studentId: string };

export interface ResultView {
  /** Already limited to what this viewer may see. */
  set: ResultSet;
  /** Subject statistics per visible section, over ALL students of that section. */
  sectionStats: Record<string, Record<string, SubjectStat>>;
  /** Subject statistics over the whole class. Student names are removed for teachers and students. */
  classStats: Record<string, SubjectStat>;
  /** Number of results in each section, and in the whole class. */
  sectionSizes: Record<string, number>;
  classSize: number;
}

export const num = (v: string | number | null | undefined): number => (v === null || v === undefined ? 0 : Number(v));
export const numOrNull = (v: string | number | null | undefined): number | null => (v === null || v === undefined ? null : Number(v));
