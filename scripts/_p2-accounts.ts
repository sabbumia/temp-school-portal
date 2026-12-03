import "./_load-env";
import { eq, inArray } from "drizzle-orm";
import { db } from "../src/db/client";
import { accounts, roles, sessions, users } from "../src/db/schema";
import { createAccount, reactivateUser, resetPassword, suspendUser } from "../src/features/users/service";
import { check, expectAppError, inRolledBackTx, loginCookie, tag } from "./_p2-helpers";

export interface Made {
  id: string;
  username: string;
  temporaryPassword: string;
}

export interface Accounts {
  teacher: Made;
  student: Made;
  admin: Made;
  /** Teacher password after the reset, which is the one that works. */
  teacherPassword: string;
}

/** Account creation, password reset, suspension and the last-admin guard. */
export async function testAccounts(actingAdminId: string): Promise<Accounts> {
  const make = (role: "teacher" | "student" | "admin", prefix: string, name: string) =>
    db.transaction((tx) => createAccount(tx, { name, username: `${prefix}_${tag}`, role, createdBy: actingAdminId }));
  const teacher = await make("teacher", "p2_t", "P2 Teacher");
  const student = await make("student", "p2_s", "P2 Student");
  const admin = await make("admin", "p2_a", "P2 Admin");

  check("staff temporary password is 14 characters", teacher.temporaryPassword.length === 14);
  check("student temporary password is 10 characters", student.temporaryPassword.length === 10);
  const [stored] = await db.select().from(accounts).where(eq(accounts.userId, teacher.id));
  check("password is stored hashed, never in clear", !!stored.password && stored.password !== teacher.temporaryPassword);
  const [fresh] = await db.select().from(users).where(eq(users.id, teacher.id));
  check("new account must change its password at first sign-in", fresh.mustChangePassword === true);

  await expectAppError("duplicate username is rejected (case-insensitive)", "CONFLICT", () =>
    db.transaction((tx) =>
      createAccount(tx, { name: "Dup", username: teacher.username.toUpperCase(), role: "teacher", createdBy: actingAdminId }),
    ),
  );
  await expectAppError("invalid username is rejected", "VALIDATION", () =>
    db.transaction((tx) => createAccount(tx, { name: "Bad", username: "a b!", role: "teacher", createdBy: null })),
  );

  check("temporary password signs in", (await loginCookie(teacher.username, teacher.temporaryPassword)) !== null);
  const reset = await db.transaction((tx) => resetPassword(tx, teacher.id));
  check("reset issues a different password", reset.temporaryPassword !== teacher.temporaryPassword);
  check("old password stops working after reset", (await loginCookie(teacher.username, teacher.temporaryPassword)) === null);
  const left = await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, teacher.id));
  check("reset ended every session", left.length === 0);
  check("new password works", (await loginCookie(teacher.username, reset.temporaryPassword)) !== null);

  await expectAppError("an admin cannot suspend themselves", "INVALID_STATE", () =>
    db.transaction((tx) => suspendUser(tx, teacher.id, teacher.id)),
  );
  await db.transaction((tx) => suspendUser(tx, teacher.id, actingAdminId));
  check("suspended user cannot sign in", (await loginCookie(teacher.username, reset.temporaryPassword)) === null);
  await expectAppError("cannot suspend twice", "INVALID_STATE", () =>
    db.transaction((tx) => suspendUser(tx, teacher.id, actingAdminId)),
  );
  await db.transaction((tx) => reactivateUser(tx, teacher.id));
  check("reactivated user can sign in again", (await loginCookie(teacher.username, reset.temporaryPassword)) !== null);
  await expectAppError("cannot reactivate an active account", "INVALID_STATE", () =>
    db.transaction((tx) => reactivateUser(tx, teacher.id)),
  );

  // Every other admin is suspended inside a transaction that is always rolled back.
  await inRolledBackTx(async (tx) => {
    const [adminRole] = await tx.select({ id: roles.id }).from(roles).where(eq(roles.key, "admin"));
    const all = await tx.select({ id: users.id }).from(users).where(eq(users.roleId, adminRole.id));
    const others = all.map((x) => x.id).filter((id) => id !== admin.id);
    await tx.update(users).set({ status: "suspended" }).where(inArray(users.id, others));
    await expectAppError("the last active admin cannot be suspended", "INVALID_STATE", () =>
      suspendUser(tx, admin.id, others[0]),
    );
  });

  await db.update(users).set({ mustChangePassword: false }).where(inArray(users.id, [teacher.id, student.id, admin.id]));
  return { teacher, student, admin, teacherPassword: reset.temporaryPassword };
}
