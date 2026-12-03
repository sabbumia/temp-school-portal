import "./_load-env";
import { and, eq, isNull } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db, pool } from "../src/db/client";
import { accounts, roles, users } from "../src/db/schema";
import { writeAudit } from "../src/lib/audit";
import { checkPassword } from "../src/lib/password-policy";

/**
 * Creates the first Admin once (blueprint 6.14). There is no public signup.
 * Reads username, name and a one-time password from the environment and forces
 * a password change at first login. Refuses to run if an Admin already exists.
 */
async function main() {
  const usernameValue = (process.env.ADMIN_BOOTSTRAP_USERNAME ?? "admin").trim().toLowerCase();
  const name = (process.env.ADMIN_BOOTSTRAP_NAME ?? "School Administrator").trim();
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;

  if (!password) throw new Error("ADMIN_BOOTSTRAP_PASSWORD is not set");
  const problem = checkPassword(password, "staff", usernameValue);
  if (problem) throw new Error(`ADMIN_BOOTSTRAP_PASSWORD rejected: ${problem}`);
  if (!/^[a-z0-9._-]{3,40}$/.test(usernameValue)) {
    throw new Error("ADMIN_BOOTSTRAP_USERNAME must be 3-40 chars of a-z 0-9 . _ -");
  }

  const [adminRole] = await db.select().from(roles).where(eq(roles.key, "admin"));
  if (!adminRole) throw new Error("Roles are not seeded. Run: npm run db:seed");

  const existing = await db
    .select({ id: users.id, username: users.username })
    .from(users)
    .where(and(eq(users.roleId, adminRole.id), isNull(users.deletedAt)));
  if (existing.length > 0) {
    console.log(`An Admin already exists (${existing[0].username}). Nothing to do.`);
    return;
  }

  const passwordHash = await hashPassword(password);

  const id = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({
        name,
        username: usernameValue,
        displayUsername: usernameValue,
        roleId: adminRole.id,
        status: "active",
        mustChangePassword: true,
        emailVerified: false,
      })
      .returning({ id: users.id });

    await tx.insert(accounts).values({
      userId: user.id,
      accountId: user.id,
      providerId: "credential",
      password: passwordHash,
    });

    await writeAudit(
      tx,
      { actor: { userId: null, username: "system", role: "system" } },
      {
        action: "user.create",
        module: "users",
        recordType: "user",
        recordId: user.id,
        summary: `First Admin "${usernameValue}" created by bootstrap script`,
        newData: { username: usernameValue, role: "admin", mustChangePassword: true },
      },
    );
    return user.id;
  });

  console.log(`Admin created: username "${usernameValue}" (id ${id}).`);
  console.log("The password change is forced at first login.");
  console.log("Now remove ADMIN_BOOTSTRAP_PASSWORD from .env.local.");
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
