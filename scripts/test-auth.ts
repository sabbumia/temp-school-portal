import "./_load-env";
import { eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db, pool } from "../src/db/client";
import { accounts, roles, sessions, users } from "../src/db/schema";

const base = "http://localhost:3000";
const username = `e2e_${Date.now().toString(36)}`;
const pw1 = "Temp-Pass-Alpha-91";
const pw2 = "Brand-New-Phrase-47";

class Jar {
  cookies = new Map<string, string>();
  absorb(res: Response) {
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";");
      const i = pair.indexOf("=");
      this.cookies.set(pair.slice(0, i), pair.slice(i + 1));
    }
  }
  header() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

async function post(path: string, body: unknown, jar: Jar) {
  const res = await fetch(base + path, {
    method: "POST",
    headers: { "content-type": "application/json", origin: base, cookie: jar.header() },
    body: JSON.stringify(body),
    redirect: "manual",
  });
  jar.absorb(res);
  return res;
}
async function get(path: string, jar: Jar) {
  const res = await fetch(base + path, { headers: { cookie: jar.header() }, redirect: "manual" });
  jar.absorb(res);
  return res;
}
const check = (label: string, pass: boolean, extra = "") => {
  console.log(`${pass ? "PASS" : "FAIL"}  ${label}${extra ? "  " + extra : ""}`);
  if (!pass) process.exitCode = 1;
};

async function main() {
  const [studentRole] = await db.select().from(roles).where(eq(roles.key, "student"));
  const [u] = await db
    .insert(users)
    .values({ name: "E2E Temp", username, roleId: studentRole.id, mustChangePassword: false })
    .returning({ id: users.id });
  await db.insert(accounts).values({
    userId: u.id, accountId: u.id, providerId: "credential", password: await hashPassword(pw1),
  });

  try {
    const a = new Jar();
    const b = new Jar();
    check("sign-in device A", (await post("/api/auth/sign-in/username", { username, password: pw1 }, a)).status === 200);
    check("sign-in device B", (await post("/api/auth/sign-in/username", { username, password: pw1 }, b)).status === 200);

    const rows = await db.select().from(sessions).where(eq(sessions.userId, u.id));
    const ttlDays = (rows[0].expiresAt.getTime() - Date.now()) / 86_400_000;
    check("student session lasts about 30 days", ttlDays > 29 && ttlDays < 31, `(${ttlDays.toFixed(1)} days)`);

    const dash = await get("/dashboard", a);
    check("A can open /dashboard", dash.status === 200);

    const ch = await post("/api/auth/change-password", { currentPassword: pw1, newPassword: pw2, revokeOtherSessions: true }, a);
    check("change password via Better Auth", ch.status === 200);

    const sessB = await (await get("/api/auth/get-session", b)).text();
    check("device B was signed out", sessB === "null" || !sessB.includes(username), `(${sessB.slice(0, 30)})`);
    const sessA = await (await get("/api/auth/get-session", a)).text();
    check("device A is still signed in", sessA.includes(username));

    check("old password rejected", (await post("/api/auth/sign-in/username", { username, password: pw1 }, new Jar())).status === 401);
    check("new password accepted", (await post("/api/auth/sign-in/username", { username, password: pw2 }, new Jar())).status === 200);

    // Suspension: the next request must fail even though the cookie is valid.
    await db.update(users).set({ status: "suspended" }).where(eq(users.id, u.id));
    const afterSuspend = await get("/dashboard", a);
    check("suspended user is bounced from /dashboard", afterSuspend.status >= 300 && afterSuspend.status < 400 || (await afterSuspend.clone().text()).includes("NEXT_REDIRECT"));

    // Cross-origin POST must be blocked by the proxy.
    const csrf = await fetch(base + "/api/auth/sign-in/username", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://evil.example" },
      body: JSON.stringify({ username, password: pw2 }),
    });
    check("cross-origin POST blocked", csrf.status === 403);
  } finally {
    await db.delete(users).where(eq(users.id, u.id));
    await pool.end();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
