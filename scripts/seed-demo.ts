/**
 * Demo data for trying the app: a small, fully connected school on top of
 * whatever is already in the database. Existing rows are never changed,
 * except that one existing section may gain timetable entries and assignments.
 *
 *   npm run db:seed-demo      (refuses to run twice)
 *   npm run db:remove-demo    (removes exactly what this script created)
 *
 * Every created id is written to scripts/demo-manifest.json so removal is exact.
 * Audit log rows (append-only by design) and used ID/receipt numbers stay.
 */
import "./_load-env";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import { hashPassword } from "better-auth/crypto";
import sharp from "sharp";
import { db, pool, type Tx } from "../src/db/client";
import * as s from "../src/db/schema";
import { formatAdmissionNo, formatEmployeeId, formatStudentCode, usernameFromCode } from "../src/lib/codes";
import { addDays, isoWeekday, todayIn } from "../src/lib/dates";
import { reserveSequence } from "../src/lib/numbering";
import { writeAudit, type AuditContext } from "../src/lib/audit";
import { storeUpload } from "../src/features/files/service";
import { getPrivateStorage } from "../src/lib/storage/adapter";
import {
  assignPositions,
  calculateOverallResult,
  calculateSubjectResults,
  type GradeBand,
  type SubjectMark,
} from "../src/features/exams/grading";
import { PERMISSIONS, defaultPermissionsFor } from "../src/lib/permissions";

export const DEMO_PASSWORD = "Demo-Pass-2026";
const MANIFEST = join(process.cwd(), "scripts", "demo-manifest.json");

/* ------------------------------ helpers ------------------------------ */

let seed = 20261207;
/** Deterministic random numbers, so every run produces the same school. */
function rnd(): number {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)];
const between = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
const money = (n: number) => n.toFixed(2);
const pad2 = (n: number) => String(n).padStart(2, "0");

export const manifest: Record<string, unknown[]> = {};
const uploadedKeys: string[] = [];

function track(table: PgTable, keys: unknown[]) {
  const name = getTableConfig(table).name;
  (manifest[name] ??= []).push(...keys);
}

/** Insert rows (in chunks), ignore unique conflicts, record the new ids. */
async function put<T extends PgTable>(
  tx: Tx,
  table: T,
  rows: T["$inferInsert"][],
  opts: { ignoreConflicts?: boolean } = {},
): Promise<{ id: string }[]> {
  const out: { id: string }[] = [];
  for (let i = 0; i < rows.length; i += 400) {
    const chunk = rows.slice(i, i + 400);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let q: any = tx.insert(table).values(chunk);
    if (opts.ignoreConflicts) q = q.onConflictDoNothing();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res = (await q.returning({ id: (table as any).id })) as { id: string }[];
    out.push(...res);
  }
  track(table, out.map((r) => r.id));
  return out;
}

/** School days (the weekly holidays are skipped) from `from` to `to`, inclusive. */
function schoolDays(from: string, to: string, holidays: number[]): string[] {
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (!holidays.includes(isoWeekday(d))) days.push(d);
  return days;
}

/** A small, valid one-page PDF (Helvetica, ASCII text only). */
function makePdf(title: string, lines: string[]): Uint8Array {
  const esc = (t: string) => t.replace(/[\\()]/g, (m) => `\\${m}`);
  const stream = [
    "BT",
    "/F1 20 Tf",
    "72 740 Td",
    `(${esc(title)}) Tj`,
    "/F1 11 Tf",
    ...lines.flatMap((l) => ["0 -24 Td", `(${esc(l)}) Tj`]),
    "ET",
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(Buffer.byteLength(body));
    body += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(body);
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  body += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(body, "latin1"));
}

const AVATAR_COLOURS = [
  ["#4f46e5", "#7c3aed"],
  ["#0891b2", "#2563eb"],
  ["#059669", "#0d9488"],
  ["#d97706", "#dc2626"],
  ["#db2777", "#9333ea"],
  ["#2563eb", "#0ea5e9"],
];
/** A gradient square with initials, as PNG. Stands in for a real photo. */
async function avatar(name: string, i: number): Promise<Uint8Array> {
  const [a, b] = AVATAR_COLOURS[i % AVATAR_COLOURS.length];
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    <rect width="512" height="512" fill="url(#g)"/>
    <circle cx="256" cy="200" r="92" fill="#ffffff" fill-opacity="0.22"/>
    <path d="M96 470c20-96 88-150 160-150s140 54 160 150z" fill="#ffffff" fill-opacity="0.22"/>
    <text x="256" y="226" font-family="Arial, Helvetica, sans-serif" font-size="92" font-weight="700" fill="#ffffff" text-anchor="middle">${initials}</text>
  </svg>`;
  return new Uint8Array(await sharp(Buffer.from(svg)).png().toBuffer());
}

async function upload(
  tx: Tx,
  ctx: AuditContext,
  input: Parameters<typeof storeUpload>[2],
): Promise<string> {
  const f = await storeUpload(tx, ctx, input);
  uploadedKeys.push(f.storageKey);
  if (input.purpose === "student_photo" || input.purpose === "teacher_photo") {
    uploadedKeys.push(f.storageKey.replace(/\.webp$/, "-thumb.webp"));
  }
  track(s.uploadedFiles, [f.id]);
  return f.id;
}

/* ------------------------------ data ------------------------------ */

const TEACHERS = [
  { name: "Rahima Khatun", gender: "female", designation: "Senior Teacher", qualification: "MA in English", subject: "ENG" },
  { name: "Mizanur Rahman", gender: "male", designation: "Assistant Teacher", qualification: "MSc in Mathematics", subject: "MATH" },
  { name: "Farhana Akter", gender: "female", designation: "Assistant Teacher", qualification: "MSc in Chemistry", subject: "SCI" },
  { name: "Kamrul Hasan", gender: "male", designation: "Senior Teacher", qualification: "MSS in Political Science", subject: "BGS" },
  { name: "Abdullah Al Mamun", gender: "male", designation: "Assistant Teacher", qualification: "Kamil (Islamic Studies)", subject: "REL" },
  { name: "Nusrat Jahan", gender: "female", designation: "ICT Instructor", qualification: "BSc in CSE", subject: "ICT" },
] as const;

const NEW_SUBJECTS = [
  { name: "English", nameBn: "ইংরেজি", code: "ENG" },
  { name: "Mathematics", nameBn: "গণিত", code: "MATH" },
  { name: "Science", nameBn: "বিজ্ঞান", code: "SCI" },
  { name: "Bangladesh & Global Studies", nameBn: "বাংলাদেশ ও বিশ্বপরিচয়", code: "BGS" },
  { name: "Religion & Moral Education", nameBn: "ধর্ম ও নৈতিক শিক্ষা", code: "REL" },
  { name: "ICT", nameBn: "তথ্য ও যোগাযোগ প্রযুক্তি", code: "ICT" },
] as const;

const BOYS = ["Arif", "Tanvir", "Rafi", "Sakib", "Nayeem", "Imran", "Fahim", "Rakib", "Shuvo", "Tahmid", "Zarif", "Ayaan", "Rayhan", "Mahin"];
const GIRLS = ["Nusaiba", "Tasnim", "Sadia", "Raisa", "Anika", "Mehjabin", "Lamia", "Sumaiya", "Tahsin", "Nabila", "Ishrat", "Maliha", "Faiza", "Jannat"];
const SURNAMES = ["Hossain", "Rahman", "Islam", "Ahmed", "Chowdhury", "Karim", "Uddin", "Sarkar", "Haque", "Mia", "Talukder", "Siddique"];
const AREAS = ["Mirpur 10, Dhaka", "Dhanmondi 27, Dhaka", "Uttara Sector 7, Dhaka", "Mohammadpur, Dhaka", "Banasree, Dhaka", "Bashundhara R/A, Dhaka"];
const phone = () => `01${pick(["3", "5", "6", "7", "8", "9"])}${String(between(10000000, 99999999))}`;

/** Extra methods so the payment screen has a realistic list. Existing keys are left alone. */
export async function seedPaymentMethods(tx: Tx) {
  await put(
    tx,
    s.paymentMethods,
    [
      { key: "rocket", name: "Rocket", requiresReference: true, sortOrder: 5 },
      { key: "cheque", name: "Cheque", requiresReference: true, sortOrder: 6 },
    ],
    { ignoreConflicts: true },
  );
}

/** Monthly Test: all marks entered, results not yet calculated. */
export async function seedMonthlyTest(
  tx: Tx,
  o: {
    sessionId: string;
    scaleId: string;
    adminId: string;
    classIds: string[];
    subjects: { id: string; code: string }[];
    students: { enrollmentId: string; classId: string; ability: number }[];
    enteredBy: (subjectCode: string) => string;
    year: number;
  },
) {
  const [exam] = await put(tx, s.examinations, [
    { sessionId: o.sessionId, name: "Monthly Test (October)", examType: "other", startDate: `${o.year}-10-20`, endDate: `${o.year}-10-22`, resultWeight: "10", createdBy: o.adminId },
  ]);
  for (const classId of o.classIds) {
    const [ec] = await put(tx, s.examClasses, [
      { examinationId: exam.id, classId, gradingScaleId: o.scaleId, overallPassPercent: "33", status: "completed", marksLockedAt: new Date(`${o.year}-10-30T06:00:00Z`) },
    ]);
    const es = await put(
      tx,
      s.examSubjects,
      o.subjects.map((sub, i) => ({ examClassId: ec.id, subjectId: sub.id, fullMarks: "50", passMarks: "17", examDate: `${o.year}-10-${20 + i}`, sortOrder: i + 1 })),
    );
    await put(
      tx,
      s.marks,
      o.students
        .filter((st) => st.classId === classId)
        .flatMap((st) =>
          o.subjects.map((sub, i) => ({
            examSubjectId: es[i].id,
            enrollmentId: st.enrollmentId,
            markStatus: "scored",
            marksObtained: money(Math.max(10, Math.min(50, Math.round(50 * (st.ability + (rnd() - 0.5) * 0.2))))),
            enteredBy: o.enteredBy(sub.code),
            enteredAt: new Date(`${o.year}-10-25T08:00:00Z`),
            isLocked: true,
          })),
        ),
    );
  }
}

/* ------------------------------ main ------------------------------ */

async function main() {
  if (existsSync(MANIFEST)) {
    throw new Error("Demo data is already in the database (scripts/demo-manifest.json exists). Run `npm run db:remove-demo` first.");
  }

  // Everything this script builds on must already exist.
  const [session] = await db.select().from(s.academicSessions).where(eq(s.academicSessions.isCurrent, true));
  if (!session) throw new Error("No current academic session. Create one in the app first.");
  const roleRows = await db.select().from(s.roles);
  const roleId = Object.fromEntries(roleRows.map((r) => [r.key, r.id])) as Record<"admin" | "teacher" | "student", string>;
  const [admin] = await db
    .select()
    .from(s.users)
    .where(and(eq(s.users.roleId, roleId.admin), isNull(s.users.deletedAt)))
    .orderBy(asc(s.users.createdAt))
    .limit(1);
  if (!admin) throw new Error("No Admin user. Run `npm run db:create-admin` first.");

  const classRows = await db.select().from(s.classes).orderBy(asc(s.classes.levelOrder));
  const cls = (name: string) => {
    const c = classRows.find((x) => x.name === name);
    if (!c) throw new Error(`Class "${name}" is missing. Run \`npm run db:seed\` first.`);
    return c;
  };
  const feeHeadRows = await db.select().from(s.feeHeads);
  const head = (code: string) => feeHeadRows.find((h) => h.code === code)!;
  const methodRows = await db.select().from(s.paymentMethods);
  const method = (key: string) => methodRows.find((m) => m.key === key)!;
  const periods = (await db.select().from(s.timetablePeriods).orderBy(asc(s.timetablePeriods.sortOrder))).filter(
    (p) => p.kind === "lesson" && p.isActive,
  );
  const [scale] = await db.select().from(s.gradingScales).where(eq(s.gradingScales.isDefault, true));
  if (!scale) throw new Error("No default grading scale. Run `npm run db:seed` first.");
  const bands: GradeBand[] = (
    await db.select().from(s.grades).where(eq(s.grades.gradingScaleId, scale.id)).orderBy(asc(s.grades.sortOrder))
  ).map((g) => ({ gradeLabel: g.gradeLabel, minPercent: g.minPercent, maxPercent: g.maxPercent, gradePoint: g.gradePoint ?? "0", isFail: g.isFail }));
  const settingRows = await db.select().from(s.settings);
  const setting = (k: string) => settingRows.find((r) => r.key === k)?.value;
  const holidays = (setting("school.weekly_holidays") as number[] | undefined) ?? [5, 6];
  const receiptPrefix = (setting("receipt.prefix") as string | undefined) ?? "RC";
  const today = todayIn((setting("school.timezone") as string | undefined) ?? "Asia/Dhaka");
  const year = Number(today.slice(0, 4));

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const ctx: AuditContext = { actor: { userId: admin.id, username: admin.username, role: "admin" } };

  console.log(`Seeding demo data into session "${session.name}" (today ${today})...`);

  await db.transaction(async (tx) => {
    /* ---------- extra academic sessions (past and future, no data) ---------- */
    await put(
      tx,
      s.academicSessions,
      [
        { name: `${year - 3}`, startDate: `${year - 3}-01-01`, endDate: `${year - 3}-12-31`, status: "closed" },
        { name: `${year - 2}`, startDate: `${year - 2}-01-01`, endDate: `${year - 2}-12-31`, status: "closed" },
        { name: `${year - 1}`, startDate: `${year - 1}-01-01`, endDate: `${year - 1}-12-31`, status: "closed" },
        { name: `${year + 1}`, startDate: `${year + 1}-01-01`, endDate: `${year + 1}-12-31`, status: "planned" },
        { name: `${year + 2}`, startDate: `${year + 2}-01-01`, endDate: `${year + 2}-12-31`, status: "planned" },
      ],
      { ignoreConflicts: true },
    );

    /* ---------- subjects (Bangla may already exist) ---------- */
    await put(tx, s.subjects, NEW_SUBJECTS.map((x) => ({ ...x, subjectType: x.code === "ICT" ? "optional" : "core" })), {
      ignoreConflicts: true,
    });
    if (!(await tx.select().from(s.subjects)).some((x) => x.name.toLowerCase() === "bangla")) {
      await put(tx, s.subjects, [{ name: "Bangla", nameBn: "বাংলা", code: "BAN" }], { ignoreConflicts: true });
    }
    const subjectRows = await tx.select().from(s.subjects);
    const subj = (code: string) => {
      const found = subjectRows.find((x) => x.code === code);
      if (!found) throw new Error(`Subject ${code} is missing`);
      return found;
    };
    const bangla = subjectRows.find((x) => x.name.toLowerCase() === "bangla")!;
    const SUBJECTS = [bangla, subj("ENG"), subj("MATH"), subj("SCI"), subj("BGS"), subj("REL"), subj("ICT")];

    /* ---------- users + accounts ---------- */
    async function makeUser(name: string, username: string, role: "teacher" | "student") {
      const [u] = await tx
        .insert(s.users)
        .values({
          name,
          username,
          displayUsername: username,
          roleId: roleId[role],
          status: "active",
          mustChangePassword: false,
          passwordChangedAt: new Date(),
          createdBy: admin.id,
        })
        .returning({ id: s.users.id });
      track(s.users, [u.id]);
      const [a] = await tx
        .insert(s.accounts)
        .values({ userId: u.id, accountId: u.id, providerId: "credential", password: passwordHash })
        .returning({ id: s.accounts.id });
      track(s.accounts, [a.id]);
      return u.id;
    }

    /* ---------- teachers ---------- */
    // The existing teacher (if any) keeps Bangla; six demo teachers take the other subjects.
    const [existingTeacher] = await tx
      .select()
      .from(s.teachers)
      .where(and(isNull(s.teachers.deletedAt), eq(s.teachers.employmentStatus, "active")))
      .orderBy(asc(s.teachers.createdAt))
      .limit(1);

    const empSeqs = await reserveSequence(tx, "employee_id", TEACHERS.length);
    const demoTeachers: { id: string; userId: string; name: string; subjectCode: string }[] = [];
    for (const [i, t] of TEACHERS.entries()) {
      const employeeId = formatEmployeeId(empSeqs[i]);
      const userId = await makeUser(t.name, usernameFromCode(employeeId), "teacher");
      const id = crypto.randomUUID();
      const photo = await upload(tx, ctx, {
        bytes: await avatar(t.name, i),
        originalName: "photo.png",
        purpose: "teacher_photo",
        entityType: "teacher",
        entityId: id,
      });
      await put(tx, s.teachers, [
        {
          id,
          userId,
          employeeId,
          fullName: t.name,
          gender: t.gender,
          dateOfBirth: `${between(1978, 1995)}-${pad2(between(1, 12))}-${pad2(between(1, 28))}`,
          phone: phone(),
          email: `${t.name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`,
          address: pick(AREAS),
          nationalIdNo: String(between(1000000000, 9999999999)),
          qualification: t.qualification,
          designation: t.designation,
          joiningDate: `${between(2015, year - 1)}-${pad2(between(1, 12))}-01`,
          photoFileId: photo,
          emergencyContactName: `${pick(BOYS)} ${pick(SURNAMES)}`,
          emergencyContactPhone: phone(),
          isPublic: i < 4,
          createdBy: admin.id,
        },
      ]);
      demoTeachers.push({ id, userId, name: t.name, subjectCode: t.subject });
    }
    const banglaTeacher = existingTeacher ?? demoTeachers[0];
    const teacherFor = (code: string) =>
      code === bangla.code ? banglaTeacher.id : demoTeachers.find((t) => t.subjectCode === code)!.id;
    const allTeachers = [...(existingTeacher ? [{ id: existingTeacher.id, userId: existingTeacher.userId }] : []), ...demoTeachers];
    const userOfTeacher = new Map(allTeachers.map((t) => [t.id, t.userId ?? admin.id]));

    /* ---------- teacher salaries ---------- */
    await put(
      tx,
      s.teacherSalaries,
      demoTeachers.flatMap((t, i) => {
        const basic = 22000 + i * 2500;
        const rows: (typeof s.teacherSalaries.$inferInsert)[] = [
          { teacherId: t.id, effectiveFrom: `${year}-01-01`, basicAmount: money(basic), allowances: money(4000), deductions: money(500), recordedBy: admin.id },
        ];
        if (i % 2 === 0) {
          rows.push({ teacherId: t.id, effectiveFrom: `${year}-07-01`, basicAmount: money(basic + 2000), allowances: money(4500), deductions: money(500), notes: "Annual increment", recordedBy: admin.id });
        }
        return rows;
      }),
    );

    /* ---------- sections: keep the existing ones, add five more ---------- */
    const existingSections = await tx.select().from(s.sections).where(eq(s.sections.sessionId, session.id));
    const wanted = [
      { cls: "Class 1", name: "A" },
      { cls: "Class 1", name: "B" },
      { cls: "Class 2", name: "A" },
      { cls: "Class 3", name: "A" },
      { cls: "Class 4", name: "A" },
      { cls: "Class 5", name: "A" },
    ];
    const sectionList: { id: string; classId: string; className: string; name: string; room: string; classTeacherId: string; isNew: boolean }[] = [];
    for (const [i, w] of wanted.entries()) {
      const c = cls(w.cls);
      const found = existingSections.find((x) => x.classId === c.id && x.name === w.name);
      const room = `${100 + i + 1}`;
      if (found) {
        sectionList.push({ id: found.id, classId: c.id, className: c.name, name: found.name, room: found.room ?? room, classTeacherId: found.classTeacherId ?? demoTeachers[0].id, isNew: false });
        continue;
      }
      const ct = demoTeachers[(i - 1 + demoTeachers.length) % demoTeachers.length].id;
      const [row] = await put(tx, s.sections, [{ sessionId: session.id, classId: c.id, name: w.name, capacity: 40, classTeacherId: ct, room }]);
      sectionList.push({ id: row.id, classId: c.id, className: c.name, name: w.name, room, classTeacherId: ct, isNew: true });
    }
    const demoClassIds = [...new Set(sectionList.map((x) => x.classId))];

    /* ---------- class subjects, teacher assignments ---------- */
    await put(
      tx,
      s.classSubjects,
      demoClassIds.flatMap((classId) =>
        SUBJECTS.map((sub, i) => ({
          sessionId: session.id,
          classId,
          subjectId: sub.id,
          isOptional: sub.code === "ICT",
          fullMarks: "100",
          passMarks: "33",
          countsInTotal: true,
          sortOrder: i + 1,
        })),
      ),
      { ignoreConflicts: true },
    );
    await put(
      tx,
      s.teacherAssignments,
      sectionList.flatMap((sec) =>
        SUBJECTS.map((sub) => ({ sessionId: session.id, teacherId: teacherFor(sub.code), sectionId: sec.id, subjectId: sub.id })),
      ),
      { ignoreConflicts: true },
    );

    /* ---------- timetable: Latin square, so no teacher is in two rooms at once ---------- */
    const DAYS = [7, 1, 2, 3, 4].filter((d) => !holidays.includes(d));
    await put(
      tx,
      s.timetableEntries,
      sectionList.flatMap((sec, si) =>
        DAYS.flatMap((day, di) =>
          periods.map((p, pi) => {
            const sub = SUBJECTS[(si + pi + di * 2) % SUBJECTS.length];
            return { sessionId: session.id, sectionId: sec.id, dayOfWeek: day, periodId: p.id, subjectId: sub.id, teacherId: teacherFor(sub.code), room: sec.room };
          }),
        ),
      ),
      { ignoreConflicts: true },
    );

    /* ---------- students, families, enrollments, history ---------- */
    const perSection = (sec: (typeof sectionList)[number]) => (sec.isNew ? 5 : 3);
    const totalStudents = sectionList.reduce((n, sec) => n + perSection(sec), 0);
    const codeSeqs = await reserveSequence(tx, `student_code:${year}`, totalStudents);
    const admSeqs = await reserveSequence(tx, `admission_no:${year}`, totalStudents);

    type DemoStudent = { id: string; userId: string; name: string; enrollmentId: string; section: (typeof sectionList)[number]; ability: number; familyPhone: string };
    const demoStudents: DemoStudent[] = [];
    let n = 0;
    type Family = { id: string; surname: string; phone: string };
    let siblingFamily: Family | null = null;

    for (const sec of sectionList) {
      const [{ maxRoll }] = await tx
        .select({ maxRoll: sql<number>`coalesce(max(${s.studentEnrollments.rollNo}), 0)::int` })
        .from(s.studentEnrollments)
        .where(eq(s.studentEnrollments.sectionId, sec.id));
      const level = classRows.findIndex((c) => c.id === sec.classId);
      for (let k = 0; k < perSection(sec); k++) {
        const female = n % 2 === 1;
        const first = female ? GIRLS[n % GIRLS.length] : BOYS[n % BOYS.length];
        // Every seventh student is a younger sibling of the previous family.
        const sibling: Family | null = n % 7 === 6 ? siblingFamily : null;
        const surname: string = sibling ? sibling.surname : SURNAMES[n % SURNAMES.length];
        const fullName = `${first} ${surname}`;
        let familyId: string;
        let familyPhone: string;
        if (sibling) {
          familyId = sibling.id;
          familyPhone = sibling.phone;
        } else {
          familyPhone = phone();
          const [fam]: { id: string }[] = await put(tx, s.families, [
            {
              fatherName: `${pick(BOYS)} ${surname}`,
              fatherOccupation: pick(["Businessman", "Engineer", "Banker", "Doctor", "Government Service", "Teacher"]),
              motherName: `${pick(GIRLS)} Begum`,
              motherOccupation: pick(["Homemaker", "Teacher", "Nurse", "Banker"]),
              guardianName: null,
              guardianRelationship: "Father",
              guardianPhone: familyPhone,
              guardianAddress: pick(AREAS),
              emergencyContactName: `${pick(BOYS)} ${surname}`,
              emergencyContactPhone: phone(),
              emergencyContactRelation: "Uncle",
            },
          ]);
          familyId = fam.id;
          siblingFamily = { id: fam.id, surname, phone: familyPhone };
        }

        const code = formatStudentCode(year, codeSeqs[n]);
        const userId = await makeUser(fullName, usernameFromCode(code), "student");
        const id = crypto.randomUUID();
        const photo = await upload(tx, ctx, {
          bytes: await avatar(fullName, n),
          originalName: "photo.png",
          purpose: "student_photo",
          entityType: "student",
          entityId: id,
        });
        const birthYear = year - 6 - level + 2; // Class 1 children are about 6-7
        const admissionDate = `${year}-01-${pad2(between(2, 15))}`;
        await put(tx, s.students, [
          {
            id,
            userId,
            studentCode: code,
            admissionNo: formatAdmissionNo(year, admSeqs[n]),
            fullName,
            gender: female ? "female" : "male",
            dateOfBirth: `${birthYear}-${pad2(between(1, 12))}-${pad2(between(1, 28))}`,
            bloodGroup: pick(["A+", "B+", "O+", "AB+", "O-", "B-"]),
            religion: pick(["Islam", "Islam", "Islam", "Hinduism", "Christianity"]),
            presentAddress: pick(AREAS),
            permanentAddress: pick(AREAS),
            phone: null,
            previousSchoolName: level > 4 ? pick(["Sunbeams Primary", "Green Field School", "Little Flowers KG"]) : null,
            admissionDate,
            familyId,
            photoFileId: photo,
            internalNotes: "Demo data",
            createdBy: admin.id,
          },
        ]);
        const [enr] = await put(tx, s.studentEnrollments, [
          { studentId: id, sessionId: session.id, classId: sec.classId, sectionId: sec.id, rollNo: maxRoll + k + 1, status: "active", enrolledOn: admissionDate },
        ]);
        await put(tx, s.studentHistory, [
          { studentId: id, eventType: "admission", eventDate: admissionDate, sessionId: session.id, toSectionId: sec.id, details: { class: sec.className, section: sec.name }, recordedBy: admin.id },
        ]);
        // Ability drives attendance and marks; two students are set up to struggle.
        const ability = n % 9 === 4 ? 0.3 + rnd() * 0.08 : 0.5 + rnd() * 0.45;
        demoStudents.push({ id, userId, name: fullName, enrollmentId: enr.id, section: sec, ability, familyPhone });
        n++;
      }
    }
    console.log(`  ${demoTeachers.length} teachers, ${demoStudents.length} students, ${sectionList.filter((x) => x.isNew).length} new sections`);

    /* ---------- student attendance (5 weeks), corrections ---------- */
    const attDays = schoolDays(addDays(today, -35), today, holidays);
    const unmarkedToday = new Set(sectionList.filter((x) => !x.isNew).map((x) => x.id)); // keep "to mark" visible
    unmarkedToday.add(sectionList.find((x) => x.className === "Class 3")!.id);
    const attRows: (typeof s.studentAttendance.$inferInsert)[] = [];
    for (const st of demoStudents) {
      for (const d of attDays) {
        if (d === today && unmarkedToday.has(st.section.id)) continue;
        const r = rnd();
        const pAbsent = 0.02 + (1 - st.ability) * 0.18;
        const status = r < pAbsent ? "absent" : r < pAbsent + 0.06 ? "late" : r < pAbsent + 0.08 ? "leave" : "present";
        attRows.push({
          enrollmentId: st.enrollmentId,
          attendanceDate: d,
          status,
          remark: status === "leave" ? "Family programme" : status === "late" ? "Traffic" : null,
          markedBy: userOfTeacher.get(st.section.classTeacherId) ?? admin.id,
          markedAt: new Date(`${d}T03:30:00Z`),
        });
      }
    }
    const attIds = await put(tx, s.studentAttendance, attRows);
    const absences = attRows.map((r, i) => ({ r, id: attIds[i].id })).filter((x) => x.r.status === "absent").slice(0, 5);
    for (const a of absences) {
      await tx.update(s.studentAttendance).set({ status: "late", remark: "Corrected: arrived after roll call" }).where(eq(s.studentAttendance.id, a.id));
    }
    await put(
      tx,
      s.attendanceCorrections,
      absences.map((a) => ({ attendanceId: a.id, oldStatus: "absent", newStatus: "late", reason: "Guardian confirmed the student arrived after roll call.", correctedBy: admin.id })),
    );

    /* ---------- teacher attendance, leave ---------- */
    const tAttDays = schoolDays(addDays(today, -21), today, holidays);
    await put(
      tx,
      s.teacherAttendance,
      allTeachers.flatMap((t) =>
        tAttDays.map((d) => {
          const r = rnd();
          const status = r < 0.04 ? "absent" : r < 0.12 ? "late" : r < 0.15 ? "half_day" : "present";
          return {
            teacherId: t.id,
            attendanceDate: d,
            status,
            checkInTime: status === "absent" ? null : status === "late" ? `09:${pad2(between(5, 25))}:00` : `08:${pad2(between(30, 55))}:00`,
            checkOutTime: status === "absent" ? null : status === "half_day" ? "11:30:00" : `14:${pad2(between(0, 30))}:00`,
            markedBy: admin.id,
          };
        }),
      ),
      { ignoreConflicts: true },
    );
    await put(tx, s.leaveRequests, [
      { teacherId: demoTeachers[0].id, leaveType: "casual", fromDate: addDays(today, 3), toDate: addDays(today, 4), reason: "Family wedding in Sylhet" },
      { teacherId: demoTeachers[2].id, leaveType: "sick", fromDate: addDays(today, 1), toDate: addDays(today, 1), reason: "Doctor's appointment" },
      { teacherId: demoTeachers[4].id, leaveType: "other", fromDate: addDays(today, 10), toDate: addDays(today, 12), reason: "Training workshop at NAEM" },
      { teacherId: demoTeachers[1].id, leaveType: "sick", fromDate: addDays(today, -20), toDate: addDays(today, -19), reason: "Fever", status: "approved", decidedBy: admin.id, decidedAt: new Date(), decisionNote: "Get well soon." },
      { teacherId: demoTeachers[3].id, leaveType: "casual", fromDate: addDays(today, -12), toDate: addDays(today, -12), reason: "Personal work", status: "approved", decidedBy: admin.id, decidedAt: new Date() },
      { teacherId: demoTeachers[5].id, leaveType: "unpaid", fromDate: addDays(today, -5), toDate: addDays(today, -1), reason: "Travel", status: "rejected", decidedBy: admin.id, decidedAt: new Date(), decisionNote: "Clashes with exam preparation week." },
    ]);

    /* ---------- academic calendar ---------- */
    await put(tx, s.academicEvents, [
      { sessionId: session.id, title: "Annual Sports Day", eventType: "event", startDate: addDays(today, 3), endDate: addDays(today, 3), description: "Track events and prize giving on the school field.", createdBy: admin.id },
      { sessionId: session.id, title: "Parent-Teacher Meeting", eventType: "meeting", startDate: addDays(today, 5), endDate: addDays(today, 5), description: "Discuss half-yearly results and annual exam preparation.", createdBy: admin.id },
      { sessionId: session.id, title: "Victory Day", eventType: "holiday", startDate: `${year}-12-16`, endDate: `${year}-12-16`, isSchoolClosed: true, createdBy: admin.id },
      { sessionId: session.id, title: "Annual Examination", eventType: "exam", startDate: `${year}-12-20`, endDate: `${year}-12-28`, createdBy: admin.id },
      { sessionId: session.id, title: "Winter Vacation", eventType: "closure", startDate: `${year}-12-29`, endDate: `${year}-12-31`, isSchoolClosed: true, createdBy: admin.id },
      { sessionId: session.id, title: "Science Fair", eventType: "event", startDate: addDays(today, -25), endDate: addDays(today, -25), description: "Projects by Classes 3 to 5.", createdBy: admin.id },
    ]);

    /* ---------- extra grading scales ---------- */
    const scaleDefs = [
      { name: "Secondary (SSC) Scale", bands: [["A+", 80, 100, 5], ["A", 70, 79.99, 4], ["A-", 60, 69.99, 3.5], ["B", 50, 59.99, 3], ["C", 40, 49.99, 2], ["D", 33, 39.99, 1], ["F", 0, 32.99, 0]] },
      { name: "Kindergarten Stars", bands: [["Excellent", 85, 100, 4], ["Very Good", 70, 84.99, 3], ["Good", 50, 69.99, 2], ["Needs Practice", 0, 49.99, 1]] },
      { name: "Pass / Fail", bands: [["Pass", 33, 100, 1], ["Fail", 0, 32.99, 0]] },
      { name: "Ten-Point Bands", bands: [["90s", 90, 100, 5], ["80s", 80, 89.99, 4.5], ["70s", 70, 79.99, 4], ["60s", 60, 69.99, 3.5], ["50s", 50, 59.99, 3], ["Below 50", 0, 49.99, 0]] },
    ] as const;
    for (const def of scaleDefs) {
      const [sc] = await put(tx, s.gradingScales, [{ name: def.name, description: "Demo scale", isDefault: false, isActive: def.name !== "Ten-Point Bands", maxGradePoint: money(Math.max(...def.bands.map((b) => b[3]))) }]);
      await put(
        tx,
        s.grades,
        def.bands.map(([label, lo, hi, gp], i) => ({ gradingScaleId: sc.id, gradeLabel: label, minPercent: money(lo), maxPercent: money(hi), gradePoint: money(gp), isFail: gp === 0, sortOrder: i + 1 })),
      );
    }

    /* ---------- exams ---------- */
    const byClass = (classId: string) => demoStudents.filter((x) => x.section.classId === classId);

    // 1) Half Yearly: marks entered and locked, results calculated and published.
    const [half] = await put(tx, s.examinations, [{ sessionId: session.id, name: "Half Yearly Examination", examType: "midterm", startDate: `${year}-06-14`, endDate: `${year}-06-25`, resultWeight: "40", createdBy: admin.id }]);
    const resultSnapshots: { resultId: string; total: string; pct: number }[] = [];
    const markIdsForRevision: { id: string; old: string; new: string; teacherUser: string }[] = [];
    for (const classId of demoClassIds) {
      const [ec] = await put(tx, s.examClasses, [{ examinationId: half.id, classId, gradingScaleId: scale.id, overallPassPercent: "33", status: "published", marksLockedAt: new Date(`${year}-07-01T06:00:00Z`), publishedAt: new Date(`${year}-07-05T06:00:00Z`), publishedBy: admin.id }]);
      const esRows = await put(
        tx,
        s.examSubjects,
        SUBJECTS.map((sub, i) => ({ examClassId: ec.id, subjectId: sub.id, fullMarks: "100", passMarks: "33", examDate: addDays(`${year}-06-14`, i), isOptional: sub.code === "ICT", sortOrder: i + 1 })),
      );
      const students = byClass(classId);
      const results: { id: string; percentage: number }[] = [];
      for (const st of students) {
        const subjectMarks: SubjectMark[] = SUBJECTS.map(() => {
          const v = Math.max(18, Math.min(99, Math.round(100 * (st.ability + (rnd() - 0.5) * 0.24))));
          return { marksObtained: money(v), fullMarks: "100", passMarks: "33", isOptional: false, countsInTotal: true, markStatus: "scored" };
        });
        const markRows = await put(
          tx,
          s.marks,
          subjectMarks.map((m, i) => ({
            examSubjectId: esRows[i].id,
            enrollmentId: st.enrollmentId,
            markStatus: "scored",
            marksObtained: m.marksObtained,
            enteredBy: userOfTeacher.get(teacherFor(SUBJECTS[i].code)) ?? admin.id,
            enteredAt: new Date(`${year}-06-28T08:00:00Z`),
            isLocked: true,
          })),
        );
        if (markIdsForRevision.length < 5) {
          const m = subjectMarks[2];
          markIdsForRevision.push({ id: markRows[2].id, old: money(Number(m.marksObtained) - 3), new: m.marksObtained!, teacherUser: userOfTeacher.get(teacherFor("MATH")) ?? admin.id });
        }
        const subRes = calculateSubjectResults(subjectMarks, bands);
        const overall = calculateOverallResult(subRes, subjectMarks, bands, 33);
        const [res] = await put(tx, s.examResults, [
          { examClassId: ec.id, enrollmentId: st.enrollmentId, totalMarks: overall.totalMarks, totalFullMarks: overall.totalFullMarks, percentage: money(overall.percentage), gpa: overall.gpa === null ? null : money(overall.gpa), gradeLabel: overall.gradeLabel, resultStatus: overall.resultStatus, failedSubjectCount: overall.failedSubjectCount, isPublished: true, calculatedAt: new Date(`${year}-07-02T06:00:00Z`) },
        ]);
        await put(
          tx,
          s.examResultSubjects,
          subRes.map((r, i) => ({ examResultId: res.id, examSubjectId: esRows[i].id, markStatus: "scored", marksObtained: r.marksObtained, fullMarks: r.fullMarks, gradeLabel: r.gradeLabel, gradePoint: r.gradePoint === null ? null : money(r.gradePoint), isPass: r.isPass })),
        );
        results.push({ id: res.id, percentage: overall.percentage });
        resultSnapshots.push({ resultId: res.id, total: overall.totalMarks, pct: overall.percentage });
        const present = attRows.filter((a) => a.enrollmentId === st.enrollmentId && a.status !== "absent").length;
        await put(tx, s.reportCardRemarks, [
          {
            examClassId: ec.id,
            enrollmentId: st.enrollmentId,
            classTeacherRemark: overall.percentage >= 80 ? "Outstanding work. Keep it up!" : overall.percentage >= 60 ? "Good progress; more practice in weaker subjects." : "Needs regular study and extra support at home.",
            adminRemark: overall.resultStatus === "fail" ? "Guardian meeting requested." : null,
            conductGrade: overall.percentage >= 70 ? "A" : "B",
            daysPresent: present,
            daysTotal: attDays.length,
          },
        ]);
      }
      for (const [id, pos] of assignPositions(results)) {
        await tx.update(s.examResults).set({ positionInClass: pos.classPos, positionInSection: pos.sectionPos }).where(eq(s.examResults.id, id));
      }
    }
    await put(
      tx,
      s.markRevisions,
      markIdsForRevision.map((m) => ({ markId: m.id, changeType: "edit", oldStatus: "scored", newStatus: "scored", oldMarks: m.old, newMarks: m.new, reason: "Re-check found a totalling error on the script.", changedBy: m.teacherUser, approvedBy: admin.id })),
    );
    await put(
      tx,
      s.resultCorrections,
      resultSnapshots.slice(0, 5).map((r) => ({
        examResultId: r.resultId,
        reason: "Mathematics script re-checked after a guardian request.",
        beforeSnapshot: { totalMarks: money(Number(r.total) - 3), percentage: Math.round((r.pct - 3 / 7) * 100) / 100 },
        afterSnapshot: { totalMarks: r.total, percentage: r.pct },
        requestedBy: admin.id,
        approvedBy: admin.id,
      })),
    );

    // 2) Class Test 1: open for marks entry, partly entered. Class 5 needs approval.
    const [ct] = await put(tx, s.examinations, [{ sessionId: session.id, name: "Class Test 1 (November)", examType: "class_test", startDate: addDays(today, -21), endDate: addDays(today, -19), resultWeight: "10", createdBy: admin.id }]);
    const ctSubjects = SUBJECTS.slice(0, 3); // Bangla, English, Mathematics
    for (const classId of demoClassIds) {
      const needsApproval = classRows.find((c) => c.id === classId)!.name === "Class 5";
      const [ec] = await put(tx, s.examClasses, [{ examinationId: ct.id, classId, gradingScaleId: scale.id, status: "marks_entry", requireApproval: needsApproval }]);
      const es = await put(tx, s.examSubjects, ctSubjects.map((sub, i) => ({ examClassId: ec.id, subjectId: sub.id, fullMarks: "20", passMarks: "7", examDate: addDays(today, -21 + i), sortOrder: i + 1 })));
      const rows: (typeof s.marks.$inferInsert)[] = [];
      for (const st of byClass(classId)) {
        ctSubjects.forEach((sub, i) => {
          // Bangla is fully entered, English half, Mathematics not yet.
          const entered = i === 0 || (i === 1 && rnd() < 0.5);
          const absent = entered && rnd() < 0.05;
          rows.push({
            examSubjectId: es[i].id,
            enrollmentId: st.enrollmentId,
            markStatus: !entered ? "pending" : absent ? "absent" : "scored",
            marksObtained: entered && !absent ? money(Math.max(4, Math.min(20, Math.round(20 * (st.ability + (rnd() - 0.5) * 0.2))))) : null,
            enteredBy: entered ? (userOfTeacher.get(teacherFor(sub.code)) ?? admin.id) : null,
            enteredAt: entered ? new Date() : null,
            approvalStatus: entered && needsApproval ? "pending" : "not_required",
          });
        });
      }
      await put(tx, s.marks, rows);
    }

    // 3) Annual Examination: set up, waiting to start.
    const [annual] = await put(tx, s.examinations, [{ sessionId: session.id, name: "Annual Examination", examType: "annual", startDate: `${year}-12-20`, endDate: `${year}-12-28`, resultWeight: "50", createdBy: admin.id }]);
    for (const classId of demoClassIds) {
      const [ec] = await put(tx, s.examClasses, [{ examinationId: annual.id, classId, gradingScaleId: scale.id, overallPassPercent: "33", status: "draft" }]);
      await put(tx, s.examSubjects, SUBJECTS.map((sub, i) => ({ examClassId: ec.id, subjectId: sub.id, fullMarks: "100", passMarks: "33", examDate: addDays(`${year}-12-20`, i), isOptional: sub.code === "ICT", sortOrder: i + 1 })));
    }
    // 4) Monthly Test: every mark entered, results NOT calculated yet, to try "Calculate results".
    await seedMonthlyTest(tx, { sessionId: session.id, scaleId: scale.id, adminId: admin.id, classIds: demoClassIds, subjects: SUBJECTS.slice(0, 3), students: demoStudents.map((x) => ({ enrollmentId: x.enrollmentId, classId: x.section.classId, ability: x.ability })), enteredBy: (code) => userOfTeacher.get(teacherFor(code)) ?? admin.id, year });
    console.log("  exams: Half Yearly (published), Class Test 1 (marks entry), Monthly Test (ready to calculate), Annual (draft)");

    /* ---------- fees ---------- */
    const levelOf = (classId: string) => classRows.findIndex((c) => c.id === classId);
    await put(
      tx,
      s.feeStructures,
      demoClassIds.flatMap((classId) => {
        const lv = levelOf(classId);
        return [
          { sessionId: session.id, classId, feeHeadId: head("TUITION").id, amount: money(1000 + lv * 100), dueDay: 10 },
          { sessionId: session.id, classId, feeHeadId: head("EXAM").id, amount: money(600), dueDay: null },
          { sessionId: session.id, classId, feeHeadId: head("SESSION").id, amount: money(3000), dueDay: null },
          { sessionId: session.id, classId, feeHeadId: head("TRANSPORT").id, amount: money(800), dueDay: 10 },
          { sessionId: session.id, classId, feeHeadId: head("ADMISSION").id, amount: money(5000), dueDay: null },
        ];
      }),
      { ignoreConflicts: true },
    );
    const structures = await tx.select().from(s.feeStructures).where(eq(s.feeStructures.sessionId, session.id));
    const structure = (classId: string, code: string) => structures.find((x) => x.classId === classId && x.feeHeadId === head(code).id)!;

    // Discounts and scholarships for five students.
    const adjusted = new Map<string, { type: "percent" | "fixed"; value: number }>();
    const adjustments = [
      { st: demoStudents[2], adjustmentType: "scholarship", valueType: "percent", value: 50, reason: "Merit scholarship (top of Class 1)" },
      { st: demoStudents[6], adjustmentType: "discount", valueType: "fixed", value: 200, reason: "Sibling discount" },
      { st: demoStudents[11], adjustmentType: "waiver", valueType: "percent", value: 100, reason: "Staff child fee waiver" },
      { st: demoStudents[15], adjustmentType: "discount", valueType: "percent", value: 25, reason: "Financial hardship" },
      { st: demoStudents[20], adjustmentType: "scholarship", valueType: "fixed", value: 300, reason: "Sports scholarship" },
    ] as const;
    await put(
      tx,
      s.feeAdjustments,
      adjustments.map((a) => {
        adjusted.set(a.st.enrollmentId, { type: a.valueType, value: a.value });
        return { enrollmentId: a.st.enrollmentId, feeHeadId: head("TUITION").id, adjustmentType: a.adjustmentType, valueType: a.valueType, value: money(a.value), reason: a.reason, validFrom: `${year}-01-01`, approvedBy: admin.id };
      }),
    );

    const MONTHS = [7, 8, 9, 10, 11, 12];
    const monthName = (m: number) => new Date(Date.UTC(year, m - 1, 1)).toLocaleString("en-GB", { month: "long", timeZone: "UTC" });
    type Fee = { id: string; base: number; discount: number; paid: number; month: number };
    const feesByStudent = new Map<string, Fee[]>();
    for (const [i, st] of demoStudents.entries()) {
      const classId = st.section.classId;
      const tuition = structure(classId, "TUITION");
      const adj = adjusted.get(st.enrollmentId);
      const tuitionBase = Number(tuition.amount);
      const tuitionDiscount = !adj ? 0 : adj.type === "percent" ? Math.round((tuitionBase * adj.value) / 100) : Math.min(adj.value, tuitionBase);
      const takesBus = i % 3 === 0;
      const rows: (typeof s.studentFees.$inferInsert & { month: number })[] = [
        { month: 1, enrollmentId: st.enrollmentId, feeHeadId: head("SESSION").id, feeStructureId: structure(classId, "SESSION").id, source: "generated", periodMonth: `${year}-01-01`, title: `Session Fee ${year}`, baseAmount: structure(classId, "SESSION").amount, dueDate: `${year}-01-31` },
        { month: 6, enrollmentId: st.enrollmentId, feeHeadId: head("EXAM").id, feeStructureId: structure(classId, "EXAM").id, source: "generated", periodMonth: `${year}-06-01`, title: "Exam Fee - Half Yearly", baseAmount: structure(classId, "EXAM").amount, dueDate: `${year}-06-10` },
        ...MONTHS.flatMap((m) => [
          { month: m, enrollmentId: st.enrollmentId, feeHeadId: head("TUITION").id, feeStructureId: tuition.id, source: "generated", periodMonth: `${year}-${pad2(m)}-01`, title: `Tuition Fee - ${monthName(m)} ${year}`, baseAmount: tuition.amount, discountAmount: money(tuitionDiscount), dueDate: `${year}-${pad2(m)}-10` },
          ...(takesBus ? [{ month: m, enrollmentId: st.enrollmentId, feeHeadId: head("TRANSPORT").id, feeStructureId: structure(classId, "TRANSPORT").id, source: "generated", periodMonth: `${year}-${pad2(m)}-01`, title: `Transport Fee - ${monthName(m)} ${year}`, baseAmount: structure(classId, "TRANSPORT").amount, dueDate: `${year}-${pad2(m)}-10` }] : []),
        ]),
      ];
      if (i % 8 === 3) {
        rows.push({ month: 11, enrollmentId: st.enrollmentId, feeHeadId: head("LATE").id, source: "manual", periodMonth: null, title: "Late payment fine - October", baseAmount: money(100), dueDate: `${year}-11-15` });
      }
      const ids = await put(tx, s.studentFees, rows.map(({ month: _m, ...r }) => r));
      feesByStudent.set(st.id, rows.map((r, k) => ({ id: ids[k].id, base: Number(r.baseAmount), discount: Number(r.discountAmount ?? 0), paid: 0, month: r.month })));
    }

    // Payments: most families pay every month; some fall behind, so there are dues.
    const allocations: (typeof s.paymentAllocations.$inferInsert)[] = [];
    let bkashRef = 0;
    async function collect(st: DemoStudent, date: string, fees: Fee[], partial = 1) {
      const lines = fees
        .map((f) => ({ f, amount: Math.round((f.base - f.discount - f.paid) * partial) }))
        .filter((l) => l.amount > 0);
      const amount = lines.reduce((t, l) => t + l.amount, 0);
      if (amount <= 0) return;
      const r = rnd();
      const m = r < 0.7 ? method("cash") : r < 0.9 ? method("bkash") : method("bank");
      const [{ v }] = (await tx.execute(sql`select nextval('receipt_seq')::int as v`)).rows as { v: number }[];
      const [p] = await put(tx, s.payments, [
        {
          receiptNo: `${receiptPrefix}-${String(v).padStart(6, "0")}`,
          studentId: st.id,
          paymentDate: date,
          amount: money(amount),
          methodId: m.id,
          referenceNo: m.requiresReference ? `${m.key.toUpperCase()}${Date.now().toString(36).toUpperCase()}${++bkashRef}` : null,
          payerName: `Guardian of ${st.name}`,
          receivedBy: admin.id,
          notes: partial < 1 ? "Part payment" : null,
        },
      ]);
      for (const l of lines) {
        allocations.push({ paymentId: p.id, studentFeeId: l.f.id, amount: money(l.amount) });
        l.f.paid += l.amount;
      }
    }
    for (const [i, st] of demoStudents.entries()) {
      const fees = feesByStudent.get(st.id)!;
      const habit = i % 5; // 0-2 pay on time, 3 stops after September, 4 pays part of the time
      // July: arrears (session + exam fee) plus July fees.
      await collect(st, `${year}-07-${pad2(between(3, 12))}`, fees.filter((f) => f.month <= 7));
      for (const m of [8, 9, 10, 11, 12]) {
        if (habit === 3 && m > 9) break;
        const payDay = m === 12 ? Math.min(between(1, 7), Number(today.slice(8, 10))) : between(3, 14);
        const date = `${year}-${pad2(m)}-${pad2(payDay)}`;
        if (date > today) break;
        if (m === 12 && i % 2 === 1) break; // half of December still open
        const due = fees.filter((f) => f.month === m);
        await collect(st, date, due, habit === 4 && m >= 10 ? 0.5 : 1);
      }
    }
    await put(tx, s.paymentAllocations, allocations);
    for (const fees of feesByStudent.values()) {
      for (const f of fees) {
        if (f.paid === 0) continue;
        const net = f.base - f.discount;
        await tx.update(s.studentFees).set({ paidAmount: money(f.paid), status: f.paid >= net ? "paid" : "partial" }).where(eq(s.studentFees.id, f.id));
      }
    }
    // Fully discounted rows (100% waiver) are settled with nothing to pay.
    for (const fees of feesByStudent.values()) {
      for (const f of fees) {
        if (f.base - f.discount === 0) await tx.update(s.studentFees).set({ status: "paid" }).where(eq(s.studentFees.id, f.id));
      }
    }
    // One payment entered twice by mistake and voided.
    {
      const st = demoStudents[1];
      const [{ v }] = (await tx.execute(sql`select nextval('receipt_seq')::int as v`)).rows as { v: number }[];
      await put(tx, s.payments, [
        { receiptNo: `${receiptPrefix}-${String(v).padStart(6, "0")}`, studentId: st.id, paymentDate: addDays(today, -15), amount: money(1100), methodId: method("cash").id, payerName: `Guardian of ${st.name}`, receivedBy: admin.id, status: "voided", voidedAt: new Date(), voidedBy: admin.id, voidReason: "Entered twice by mistake" },
      ]);
    }
    console.log(`  fees: ${[...feesByStudent.values()].flat().length} fee items, ${new Set(allocations.map((a) => a.paymentId)).size + 1} payments`);

    await seedPaymentMethods(tx);

    /* ---------- expenses ---------- */
    await put(
      tx,
      s.expenses,
      [
        [`${year}-07-05`, "utilities", "Electricity bill - June", 18500, "bank", "DESCO"],
        [`${year}-07-20`, "maintenance", "Classroom ceiling fan repair", 6200, "cash", "Rahim Electric"],
        [`${year}-08-08`, "stationery", "Exam papers and printer toner", 9400, "cash", "Nilkhet Paper House"],
        [`${year}-09-03`, "utilities", "Internet - quarterly", 7500, "bkash", "Link3"],
        [`${year}-10-12`, "events", "Science fair materials", 12800, "cash", "Various vendors"],
        [`${year}-11-02`, "transport", "School bus fuel - October", 24000, "bank", "Padma Oil"],
        [`${year}-11-18`, "maintenance", "Water tank cleaning", 3500, "cash", "Clean Water Services"],
        [addDays(today, -2), "events", "Sports day prizes and medals", 15600, "cash", "Sports Corner"],
      ].map(([date, category, description, amount, m, paidTo]) => ({
        expenseDate: date as string,
        category: category as string,
        description: description as string,
        amount: money(amount as number),
        methodId: method(m as string).id,
        paidTo: paidTo as string,
        recordedBy: admin.id,
      })),
    );

    /* ---------- notices, targets, attachments, reads ---------- */
    const at = (daysAgo: number) => new Date(Date.now() - daysAgo * 86400000);
    const class5 = sectionList.find((x) => x.className === "Class 5")!;
    const noticeDefs = [
      { title: "Winter vacation schedule", body: "The school will remain closed for winter vacation from 29 to 31 December. Classes resume on the first working day of January.", noticeType: "holiday", isPinned: true, ago: 1, to: ["student", "teacher"] as const },
      { title: "Annual Examination routine published", body: "The routine for the Annual Examination (20-28 December) is attached. Students must bring their admit cards every day.", noticeType: "exam", isPinned: true, ago: 2, to: ["student", "teacher"] as const },
      { title: "December tuition fee reminder", body: "Please clear December tuition and any previous dues by 10 December to avoid the late fine.", noticeType: "fee", ago: 4, to: ["student"] as const },
      { title: "Victory Day celebration", body: "Students will take part in the Victory Day parade on 16 December at 8:00 AM. Attendance is voluntary.", noticeType: "event", ago: 6, to: ["student", "teacher"] as const },
      { title: "Staff meeting on Thursday", body: "All teachers are requested to attend a staff meeting in the library at 2:30 PM to plan the annual exams.", noticeType: "general", ago: 3, to: ["teacher"] as const },
      { title: "Class 5 science fair winners", body: "Congratulations to the Class 5 teams who won the science fair. Certificates will be handed over at assembly.", noticeType: "event", ago: 9, to: ["class5"] as const },
      { title: "Urgent: early closing today", body: "Due to heavy rain, the school will close at 12:00 PM today. Guardians are requested to pick up students on time.", noticeType: "urgent", ago: 20, to: ["student", "teacher"] as const, expired: true },
    ];
    const noticeIds: string[] = [];
    for (const d of noticeDefs) {
      const [nrow] = await put(tx, s.notices, [
        { title: d.title, body: d.body, noticeType: d.noticeType, status: "published", publishAt: at(d.ago), expiresAt: "expired" in d ? at(d.ago - 1) : null, isPinned: d.isPinned ?? false, showOnPublicSite: d.noticeType === "holiday" || d.noticeType === "event", createdBy: admin.id, publishedBy: admin.id },
      ]);
      noticeIds.push(nrow.id);
      await put(
        tx,
        s.noticeTargets,
        d.to.map((aud) => (aud === "class5" ? { noticeId: nrow.id, audience: "student", classId: class5.classId, sectionId: class5.id } : { noticeId: nrow.id, audience: aud })),
      );
    }
    const [draft] = await put(tx, s.notices, [{ title: "Sports week plan (draft)", body: "Draft plan for next year's sports week. Not visible to students or teachers yet.", noticeType: "event", status: "draft", createdBy: admin.id }]);
    noticeIds.push(draft.id);

    const attachmentFor = [0, 1, 2, 3, 5];
    for (const [k, idx] of attachmentFor.entries()) {
      const d = noticeDefs[idx];
      const fileId = await upload(tx, ctx, {
        bytes: makePdf(d.title, [d.body.slice(0, 90), d.body.slice(90, 180), "", `Issued by the school office.`]),
        originalName: `${d.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`,
        purpose: "notice_attachment",
        entityType: "notice",
        entityId: noticeIds[idx],
        visibility: "student_visible",
      });
      await tx.insert(s.noticeAttachments).values({ noticeId: noticeIds[idx], fileId, sortOrder: k });
      track(s.noticeAttachments, [{ noticeId: noticeIds[idx], fileId }]);
    }
    const reads: { noticeId: string; userId: string }[] = [];
    for (const [k, st] of demoStudents.entries()) {
      for (const idx of [0, 1, 2]) if ((k + idx) % 3 !== 0) reads.push({ noticeId: noticeIds[idx], userId: st.userId });
    }
    for (const t of demoTeachers) reads.push({ noticeId: noticeIds[4], userId: t.userId });
    await tx.insert(s.noticeReads).values(reads);
    track(s.noticeReads, reads);

    /* ---------- notifications ---------- */
    const notifRows: (typeof s.notifications.$inferInsert)[] = [];
    for (const [k, st] of demoStudents.entries()) {
      notifRows.push({ userId: st.userId, type: "result", title: "Half Yearly results published", body: "Your Half Yearly Examination result is now available.", linkPath: "/student/results", readAt: k % 2 ? at(100) : null, createdAt: new Date(`${year}-07-05T06:05:00Z`) });
      notifRows.push({ userId: st.userId, type: "notice", title: "New notice: Winter vacation schedule", linkPath: "/student", readAt: k % 3 ? at(0) : null });
      if (k % 2 === 1) notifRows.push({ userId: st.userId, type: "fee_due", title: "December tuition fee is due", body: "Please pay by 10 December.", linkPath: "/student/fees" });
    }
    for (const t of demoTeachers) {
      notifRows.push({ userId: t.userId, type: "system", title: "Class Test 1 is open for marks entry", linkPath: "/teacher/marks" });
      notifRows.push({ userId: t.userId, type: "notice", title: "New notice: Staff meeting on Thursday", linkPath: "/teacher", readAt: at(1) });
    }
    await put(tx, s.notifications, notifRows);
    const absentees = demoStudents.slice(0, 6);
    await put(
      tx,
      s.notificationDeliveries,
      absentees.map((st, k) => ({
        notificationId: null,
        studentId: st.id,
        channel: "sms",
        recipient: st.familyPhone,
        templateKey: k % 2 ? "result_published" : "absence_alert",
        status: "skipped",
        attempts: 0,
        lastError: "SMS provider is not configured (demo data).",
      })),
    );

    /* ---------- documents (real PDFs in storage) ---------- */
    const docDefs = [
      { owner: { studentId: demoStudents[0].id }, purpose: "student_document", category: "birth_certificate", title: `Birth certificate - ${demoStudents[0].name}`, visible: true },
      { owner: { studentId: demoStudents[0].id }, purpose: "student_document", category: "vaccination", title: `Vaccination card - ${demoStudents[0].name}`, visible: true },
      { owner: { studentId: demoStudents[5].id }, purpose: "student_document", category: "admission_form", title: `Admission form - ${demoStudents[5].name}`, visible: false },
      { owner: { studentId: demoStudents[12].id }, purpose: "student_document", category: "transfer_certificate", title: `Previous school TC - ${demoStudents[12].name}`, visible: false },
      { owner: { teacherId: demoTeachers[0].id }, purpose: "teacher_document", category: "contract", title: `Employment contract - ${demoTeachers[0].name}`, visible: false },
      { owner: { teacherId: demoTeachers[1].id }, purpose: "teacher_document", category: "academic_certificate", title: `MSc certificate - ${demoTeachers[1].name}`, visible: false },
    ] as const;
    for (const d of docDefs) {
      const ownerId = "studentId" in d.owner ? d.owner.studentId : d.owner.teacherId;
      const fileId = await upload(tx, ctx, {
        bytes: makePdf(d.title, ["This is a sample document created as demo data.", `Category: ${d.category.replace(/_/g, " ")}`, `Issued: ${addDays(today, -200)}`]),
        originalName: `${d.category}.pdf`,
        purpose: d.purpose,
        entityType: "studentId" in d.owner ? "student" : "teacher",
        entityId: ownerId,
      });
      await put(tx, s.documents, [
        { ...d.owner, category: d.category, title: d.title, fileId, issuedOn: addDays(today, -200), visibleToStudent: d.visible, notes: "Demo data", uploadedBy: admin.id },
      ]);
    }

    /* ---------- per-user permission overrides (demo teachers only) ---------- */
    const teacherDefaults = new Set<string>(defaultPermissionsFor("teacher"));
    const wantedGrants = ["notices.manage", "reports.view", "marks.approve", "attendance.view", "timetable.manage", "documents.view", "fees.view", "reports.export", "students.print"]
      .filter((k) => PERMISSIONS.some((p) => p.key === k) && !teacherDefaults.has(k))
      .slice(0, 5);
    const permRows = await tx.select().from(s.permissions);
    const overrides = wantedGrants.map((key, k) => ({
      userId: demoTeachers[k % demoTeachers.length].userId,
      permissionId: permRows.find((p) => p.key === key)!.id,
      effect: "grant",
      reason: "Demo override: extra duty for this term",
      grantedBy: admin.id,
    }));
    if (overrides.length) {
      await tx.insert(s.userPermissions).values(overrides);
      track(s.userPermissions, overrides.map((o) => ({ userId: o.userId, permissionId: o.permissionId })));
    }

    await writeAudit(tx, ctx, {
      action: "system.demo_seed",
      module: "system",
      summary: `Demo data added: ${demoTeachers.length} teachers, ${demoStudents.length} students`,
      metadata: { tables: Object.fromEntries(Object.entries(manifest).map(([k, v]) => [k, v.length])) },
    });
  });

  writeFileSync(MANIFEST, JSON.stringify({ createdAt: new Date().toISOString(), password: DEMO_PASSWORD, uploadedKeys, tables: manifest }, null, 2));
  console.log("\nDone. Rows added per table:");
  for (const [k, v] of Object.entries(manifest).sort()) console.log(`  ${String(v.length).padStart(5)}  ${k}`);
  console.log(`\nEvery demo login uses the password: ${DEMO_PASSWORD}`);
}

// Run only when executed directly, so the helpers above can be imported.
if (process.argv[1]?.replaceAll("\\", "/").endsWith("scripts/seed-demo.ts")) main()
  .catch(async (e) => {
    console.error(e instanceof Error ? e.stack ?? e.message : e);
    // The database rolled back; remove any files already written to storage.
    if (uploadedKeys.length) {
      const { adapter } = getPrivateStorage();
      await Promise.allSettled(uploadedKeys.map((k) => adapter.delete(k)));
      console.error(`Removed ${uploadedKeys.length} uploaded objects after the failure.`);
    }
    process.exitCode = 1;
  })
  .finally(() => pool.end());
