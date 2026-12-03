import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { notices, noticeTargets } from "@/db/schema";

export async function listNotices() {
  return db.select().from(notices).orderBy(desc(notices.createdAt));
}

export async function getNoticeWithTargets(id: string) {
  const [notice] = await db.select().from(notices).where(eq(notices.id, id)).limit(1);
  if (!notice) return null;
  const targets = await db.select().from(noticeTargets).where(eq(noticeTargets.noticeId, id));
  return { ...notice, targets };
}
