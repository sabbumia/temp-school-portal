import "./_load-env";
import { eq, inArray, sql } from "drizzle-orm";
import { db, pool } from "../src/db/client";
import {
  classes,
  feeHeads,
  grades,
  gradingScales,
  paymentMethods,
  permissions,
  rolePermissions,
  roles,
  schoolProfile,
  settings,
  timetablePeriods,
} from "../src/db/schema";
import { PERMISSIONS, defaultPermissionsFor } from "../src/lib/permissions";
import {
  BELLS,
  CLASS_NAMES,
  FEE_HEADS,
  GRADE_BANDS,
  PAYMENT_METHODS,
  ROLES,
  SETTINGS,
} from "./seed-data";

/** Idempotent: safe to re-run. Never overwrites values an Admin has edited. */

async function seedRolesAndPermissions() {
  for (const r of ROLES) {
    await db
      .insert(roles)
      .values({ ...r, isSystem: true })
      .onConflictDoNothing({ target: roles.key });
  }
  const roleRows = await db.select().from(roles);
  const roleId = new Map(roleRows.map((r) => [r.key, r.id]));

  for (const perm of PERMISSIONS) {
    await db
      .insert(permissions)
      .values({ key: perm.key, module: perm.module, description: perm.description })
      .onConflictDoUpdate({
        target: permissions.key,
        set: { module: perm.module, description: perm.description },
      });
  }
  const permRows = await db.select().from(permissions);
  const permId = new Map(permRows.map((x) => [x.key, x.id]));

  // Drop catalogue rows that no longer exist in code (role links cascade).
  const known = new Set<string>(PERMISSIONS.map((x) => x.key));
  const stale = permRows.filter((x) => !known.has(x.key)).map((x) => x.id);
  if (stale.length) await db.delete(permissions).where(inArray(permissions.id, stale));

  // Default grants are written once, so Admin edits survive re-runs.
  // Admin is a wildcard in code, so only teacher and student rows are stored.
  for (const role of ["teacher", "student"] as const) {
    const rid = roleId.get(role)!;
    const existing = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(rolePermissions)
      .where(eq(rolePermissions.roleId, rid));
    if (existing[0].n > 0) continue;
    const rows = defaultPermissionsFor(role).map((k) => ({
      roleId: rid,
      permissionId: permId.get(k)!,
    }));
    if (rows.length) await db.insert(rolePermissions).values(rows).onConflictDoNothing();
  }
}

async function seedAcademic() {
  for (const [i, [name, code]] of CLASS_NAMES.entries()) {
    await db
      .insert(classes)
      .values({ name, code, levelOrder: i + 1 })
      .onConflictDoNothing({ target: classes.name });
  }
  const classRows = await db.select().from(classes);
  const ordered = [...classRows].sort((a, b) => a.levelOrder - b.levelOrder);
  for (let i = 0; i < ordered.length - 1; i++) {
    if (!ordered[i].promotesToClassId) {
      await db
        .update(classes)
        .set({ promotesToClassId: ordered[i + 1].id })
        .where(eq(classes.id, ordered[i].id));
    }
  }

  await db
    .insert(gradingScales)
    .values({
      name: "Primary Grade Scale",
      description: "Default scale (A+ to F). Confirm against school policy.",
      isDefault: true,
      maxGradePoint: "5.00",
    })
    .onConflictDoNothing({ target: gradingScales.name });
  const [scale] = await db
    .select()
    .from(gradingScales)
    .where(eq(gradingScales.name, "Primary Grade Scale"));
  const have = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(grades)
    .where(eq(grades.gradingScaleId, scale.id));
  if (have[0].n === 0) {
    await db.insert(grades).values(
      GRADE_BANDS.map((g, i) => ({
        gradingScaleId: scale.id,
        gradeLabel: g.label,
        minPercent: g.min,
        maxPercent: g.max,
        gradePoint: g.point,
        isFail: g.fail,
        sortOrder: i + 1,
      })),
    );
  }
}

async function seedFinanceAndSystem() {
  for (const [i, m] of PAYMENT_METHODS.entries()) {
    await db
      .insert(paymentMethods)
      .values({ ...m, sortOrder: i + 1 })
      .onConflictDoNothing({ target: paymentMethods.key });
  }
  for (const [i, f] of FEE_HEADS.entries()) {
    await db
      .insert(feeHeads)
      .values({ ...f, sortOrder: i + 1 })
      .onConflictDoNothing({ target: feeHeads.code });
  }
  for (const [key, value, description] of SETTINGS) {
    await db
      .insert(settings)
      .values({ key, value, description })
      .onConflictDoNothing({ target: settings.key });
  }
  // Keys dropped from the registry would otherwise sit in the table for ever
  // and show up as "unknown setting" rows on the settings page.
  const liveKeys = SETTINGS.map(([key]) => key);
  const staleSettings = (await db.select({ key: settings.key }).from(settings))
    .filter((row) => !liveKeys.includes(row.key))
    .map((row) => row.key);
  if (staleSettings.length) {
    await db.delete(settings).where(inArray(settings.key, staleSettings));
  }
  for (const [i, [name, kind, start, end]] of BELLS.entries()) {
    await db
      .insert(timetablePeriods)
      .values({ name, kind, startTime: start, endTime: end, sortOrder: i + 1 })
      .onConflictDoNothing({ target: timetablePeriods.sortOrder });
  }
  await db
    .insert(schoolProfile)
    .values({ id: 1, name: "Your School Name" })
    .onConflictDoNothing({ target: schoolProfile.id });
}

async function main() {
  await seedRolesAndPermissions();
  await seedAcademic();
  await seedFinanceAndSystem();
  console.log(
    `Seed complete: ${ROLES.length} roles, ${PERMISSIONS.length} permissions, ` +
      `${CLASS_NAMES.length} classes, ${GRADE_BANDS.length} grade bands, ` +
      `${PAYMENT_METHODS.length} payment methods, ${FEE_HEADS.length} fee heads, ` +
      `${SETTINGS.length} settings, ${BELLS.length} bell periods.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
