import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { students } from "@/db/schema";

/** The student record linked to a signed-in student login, or null. */
export async function studentIdForUser(userId: string): Promise<string | null> {
  const [row] = await db.select({ id: students.id }).from(students).where(eq(students.userId, userId)).limit(1);
  return row?.id ?? null;
}
