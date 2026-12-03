import "server-only";
import { eq, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { classes, sections, studentEnrollments } from "@/db/schema";
import { normaliseText } from "@/lib/validators";

/** "Class 5" and "5" are the same class in a file. */
const stripClass = (v: string) => normaliseText(v).replace(/^class\s+/, "");

export interface ImportSection {
  id: string;
  name: string;
  className: string;
  capacity: number | null;
  enrolled: number;
}

export interface SectionLookup {
  find(classLabel: string, sectionLabel: string): ImportSection | undefined;
  /** Seats left, decreasing as rows are accepted. Infinity when there is no capacity limit. */
  free: Map<string, number>;
}

export async function loadSectionLookup(tx: DbOrTx, sessionId: string | null): Promise<SectionLookup> {
  const rows: ImportSection[] = sessionId
    ? await tx
        .select({
          id: sections.id,
          name: sections.name,
          className: classes.name,
          capacity: sections.capacity,
          enrolled: sql<number>`count(${studentEnrollments.id}) filter (where ${studentEnrollments.status} = 'active')::int`,
        })
        .from(sections)
        .innerJoin(classes, eq(classes.id, sections.classId))
        .leftJoin(studentEnrollments, eq(studentEnrollments.sectionId, sections.id))
        .where(eq(sections.sessionId, sessionId))
        .groupBy(sections.id, classes.id)
    : [];
  const byLabel = new Map(rows.map((s) => [`${stripClass(s.className)}|${normaliseText(s.name)}`, s]));
  return {
    find: (classLabel, sectionLabel) => byLabel.get(`${stripClass(classLabel)}|${normaliseText(sectionLabel)}`),
    free: new Map(rows.map((s) => [s.id, s.capacity === null ? Infinity : s.capacity - s.enrolled])),
  };
}
