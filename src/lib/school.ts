import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { academicSessions, schoolProfile } from "@/db/schema";

export const DEFAULT_SCHOOL_NAME = "School Management System";

/** School name for the shell, report cards and receipts. Falls back safely when unset. */
export const getSchoolName = cache(async (): Promise<string> => {
  const [row] = await db.select({ name: schoolProfile.name }).from(schoolProfile).where(eq(schoolProfile.id, 1));
  return row?.name?.trim() || DEFAULT_SCHOOL_NAME;
});

export const getCurrentSession = cache(async () => {
  const [row] = await db
    .select({
      id: academicSessions.id,
      name: academicSessions.name,
      startDate: academicSessions.startDate,
      endDate: academicSessions.endDate,
    })
    .from(academicSessions)
    .where(eq(academicSessions.isCurrent, true))
    .limit(1);
  return row ?? null;
});
