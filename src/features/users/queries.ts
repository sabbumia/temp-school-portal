import "server-only";
import { and, count, desc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { activityLogs, roles, sessions, students, teachers, users } from "@/db/schema";
import { likePattern, type ListParams } from "@/lib/list-params";

export const USER_FILTERS = {
  role: ["admin", "teacher", "student"],
  status: ["active", "suspended", "archived"],
} as const;

/** Columns an Admin may see. The password hash lives in `accounts` and is never selected. */
const listColumns = {
  id: users.id,
  name: users.name,
  username: users.username,
  email: users.email,
  status: users.status,
  role: roles.key,
  lastLoginAt: users.lastLoginAt,
  mustChangePassword: users.mustChangePassword,
  createdAt: users.createdAt,
};

export async function listUsers(params: ListParams) {
  const conditions: (SQL | undefined)[] = [isNull(users.deletedAt)];
  if (params.filters.role) conditions.push(eq(roles.key, params.filters.role));
  if (params.filters.status) conditions.push(eq(users.status, params.filters.status));
  if (params.q) {
    const pattern = likePattern(params.q);
    conditions.push(or(ilike(users.name, pattern), ilike(users.username, pattern), ilike(users.email, pattern)));
  }
  const where = and(...conditions);

  const [rows, totalRow] = await Promise.all([
    db
      .select(listColumns)
      .from(users)
      .innerJoin(roles, eq(roles.id, users.roleId))
      .where(where)
      .orderBy(users.name, users.id)
      .limit(params.size)
      .offset(params.offset),
    db.select({ n: count() }).from(users).innerJoin(roles, eq(roles.id, users.roleId)).where(where),
  ]);
  return { rows, total: totalRow[0].n };
}

export async function getUserDetail(userId: string) {
  const [row] = await db
    .select({
      ...listColumns,
      roleId: users.roleId,
      lastLoginIp: users.lastLoginIp,
      lockedUntil: users.lockedUntil,
      passwordChangedAt: users.passwordChangedAt,
    })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);
  if (!row) return null;

  const [activeSessions, student, teacher, recent] = await Promise.all([
    db
      .select({ n: count() })
      .from(sessions)
      .where(and(eq(sessions.userId, userId), sql`${sessions.expiresAt} > now()`)),
    db
      .select({ id: students.id, fullName: students.fullName, code: students.studentCode })
      .from(students)
      .where(eq(students.userId, userId))
      .limit(1),
    db
      .select({ id: teachers.id, fullName: teachers.fullName, employeeId: teachers.employeeId })
      .from(teachers)
      .where(eq(teachers.userId, userId))
      .limit(1),
    db
      .select({
        id: activityLogs.id,
        occurredAt: activityLogs.occurredAt,
        action: activityLogs.action,
        summary: activityLogs.summary,
      })
      .from(activityLogs)
      .where(eq(activityLogs.actorUserId, userId))
      .orderBy(desc(activityLogs.id))
      .limit(10),
  ]);

  return {
    ...row,
    activeSessions: activeSessions[0].n,
    linkedStudent: student[0] ?? null,
    linkedTeacher: teacher[0] ?? null,
    recentActivity: recent,
  };
}
