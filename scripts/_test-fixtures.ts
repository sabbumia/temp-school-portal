import "./_load-env";
import { eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db } from "../src/db/client";
import {
  academicSessions, accounts, classes, families, roles, sections,
  studentEnrollments, students, uploadedFiles, users,
} from "../src/db/schema";
import { getPrivateStorage } from "../src/lib/storage/adapter";

export const base = "http://localhost:3000";
export const tag = Date.now().toString(36);
export const password = "Temp-Pass-Alpha-91";

export const check = (label: string, pass: boolean, extra = "") => {
  console.log(`${pass ? "PASS" : "FAIL"}  ${label}${extra ? "  " + extra : ""}`);
  if (!pass) process.exitCode = 1;
};

export async function login(username: string): Promise<string> {
  const res = await fetch(`${base}/api/auth/sign-in/username`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: base },
    body: JSON.stringify({ username, password }),
  });
  if (res.status !== 200) throw new Error(`login failed for ${username}: ${res.status}`);
  return res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
}

export function fileRequest(id: string, cookie: string | null, query = "") {
  return fetch(`${base}/api/files/${id}${query}`, {
    headers: cookie ? { cookie } : {},
    redirect: "manual",
  });
}

export interface Person { username: string; studentId: string; userId: string }

/** Tracks everything a test creates so cleanup removes exactly that. */
export class Fixtures {
  userIds: string[] = [];
  studentIds: string[] = [];
  fileIds: string[] = [];
  familyId?: string;
  sessionId?: string;
  classId?: string;
  sectionId?: string;

  /** Two students with logins in one section of a throwaway session. */
  async createTwoStudents(): Promise<[Person, Person]> {
    const [studentRole] = await db.select().from(roles).where(eq(roles.key, "student"));
    const [session] = await db.insert(academicSessions).values({
      name: `E2E-${tag}`, startDate: "2090-01-01", endDate: "2090-12-31", isCurrent: false,
    }).returning();
    this.sessionId = session.id;
    const [cls] = await db.insert(classes).values({
      name: `E2E Class ${tag}`, code: `E${tag}`.slice(0, 8), levelOrder: 900 + Math.floor(Math.random() * 90000),
    }).returning();
    this.classId = cls.id;
    const [sec] = await db.insert(sections).values({ sessionId: session.id, classId: cls.id, name: "A" }).returning();
    this.sectionId = sec.id;
    const [fam] = await db.insert(families).values({
      fatherName: "Test", guardianPhone: "01700000000", emergencyContactPhone: "01700000000",
    }).returning();
    this.familyId = fam.id;

    const people: Person[] = [];
    for (const n of ["a", "b"]) {
      const username = `e2e_${n}_${tag}`;
      const [u] = await db.insert(users).values({
        name: `E2E ${n}`, username, roleId: studentRole.id, mustChangePassword: false,
      }).returning();
      await db.insert(accounts).values({
        userId: u.id, accountId: u.id, providerId: "credential", password: await hashPassword(password),
      });
      const [s] = await db.insert(students).values({
        userId: u.id, studentCode: `T-${tag}-${n}`, admissionNo: `T-${tag}-${n}`, fullName: `E2E Student ${n}`,
        gender: "male", dateOfBirth: "2015-01-01", admissionDate: "2026-01-01", familyId: fam.id,
      }).returning();
      await db.insert(studentEnrollments).values({
        studentId: s.id, sessionId: session.id, classId: cls.id, sectionId: sec.id,
        rollNo: n === "a" ? 1 : 2, enrolledOn: "2090-01-01",
      });
      this.userIds.push(u.id);
      this.studentIds.push(s.id);
      people.push({ username, studentId: s.id, userId: u.id });
    }
    return [people[0], people[1]];
  }

  async cleanup() {
    const { adapter } = getPrivateStorage();
    for (const id of this.fileIds) {
      const [f] = await db.select().from(uploadedFiles).where(eq(uploadedFiles.id, id));
      if (f) {
        await adapter.delete(f.storageKey).catch(() => {});
        await adapter.delete(f.storageKey.replace(/\.webp$/, "-thumb.webp")).catch(() => {});
      }
    }
    for (const sid of this.studentIds) await db.update(students).set({ photoFileId: null }).where(eq(students.id, sid));
    for (const sid of this.studentIds) await db.delete(studentEnrollments).where(eq(studentEnrollments.studentId, sid));
    for (const sid of this.studentIds) await db.delete(students).where(eq(students.id, sid));
    for (const id of this.fileIds) await db.delete(uploadedFiles).where(eq(uploadedFiles.id, id));
    for (const uid of this.userIds) await db.delete(users).where(eq(users.id, uid));
    if (this.familyId) await db.delete(families).where(eq(families.id, this.familyId));
    if (this.sectionId) await db.delete(sections).where(eq(sections.id, this.sectionId));
    if (this.classId) await db.delete(classes).where(eq(classes.id, this.classId));
    if (this.sessionId) await db.delete(academicSessions).where(eq(academicSessions.id, this.sessionId));
  }
}
