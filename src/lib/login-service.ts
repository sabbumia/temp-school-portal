import "server-only";
import { eq } from "drizzle-orm";
import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { db } from "@/db/client";
import { sessions, users } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { auth } from "@/lib/auth";
import { databaseRateLimitStorage as limiter } from "@/lib/rate-limit-storage";
import { getRequestInfo } from "@/lib/request-context";
import { SHARED_COMPUTER_TTL_MS } from "@/lib/session-policy";

const MAX_FAILURES = 5;
const WINDOW_SEC = 15 * 60;
const GENERIC_ERROR = "Invalid username or password.";

export type LoginOutcome =
  | { ok: true; mustChangePassword: boolean }
  | { ok: false; message: string };

/**
 * Brute-force protection (blueprint 8.1): 5 failures per username in 15 minutes,
 * then a 15-minute lock. Wrong username and wrong password give identical text.
 * Every failure, lockout and success is audited.
 */
export async function loginWithPassword(input: {
  username: string;
  password: string;
  sharedComputer: boolean;
}): Promise<LoginOutcome> {
  const username = input.username.trim().toLowerCase();
  const info = await getRequestInfo();
  const failKey = `login:fail:${username}`;
  const ipKey = info.ipAddress ? `login:ip:${info.ipAddress}` : null;
  const base = {
    ipAddress: info.ipAddress,
    userAgent: info.userAgent,
    requestId: info.requestId,
  };
  const anon = { userId: null, username, role: null };

  const current = await limiter.peek(failKey, WINDOW_SEC);
  if (current.count >= MAX_FAILURES) {
    return { ok: false, message: `Too many failed attempts. Try again in ${Math.ceil(current.retryAfter / 60)} minutes.` };
  }
  if (ipKey) {
    const ip = await limiter.consume(ipKey, { window: WINDOW_SEC, max: 30 });
    if (!ip.allowed) {
      return { ok: false, message: "Too many attempts from this network. Try again later." };
    }
  }

  try {
    const result = await auth.api.signInUsername({
      body: { username, password: input.password },
      headers: await headers(),
    });

    await limiter.reset(failKey);
    const userId = result.user.id;

    if (input.sharedComputer) {
      await db
        .update(sessions)
        .set({ expiresAt: new Date(Date.now() + SHARED_COMPUTER_TTL_MS) })
        .where(eq(sessions.token, result.token));
    }

    const [u] = await db
      .update(users)
      .set({ lastLoginAt: new Date(), lastLoginIp: info.ipAddress })
      .where(eq(users.id, userId))
      .returning({ mustChange: users.mustChangePassword, role: users.roleId });

    await writeAudit(
      db,
      { actor: { userId, username, role: null }, ...base },
      {
        action: "auth.login",
        module: "auth",
        recordType: "user",
        recordId: userId,
        summary: `${username} signed in`,
        metadata: { sharedComputer: input.sharedComputer },
      },
    );
    return { ok: true, mustChangePassword: u?.mustChange ?? true };
  } catch (error) {
    if (!(error instanceof APIError)) throw error;

    await limiter.consume(failKey, { window: WINDOW_SEC, max: MAX_FAILURES });
    const after = await limiter.peek(failKey, WINDOW_SEC);
    await writeAudit(
      db,
      { actor: anon, ...base },
      {
        action: "auth.login_failed",
        module: "auth",
        summary: `Failed sign-in for "${username.slice(0, 40)}"`,
      },
    );

    if (after.count >= MAX_FAILURES) {
      // Reached the limit: lock the real account too, if the username exists.
      const lockedUntil = new Date(Date.now() + WINDOW_SEC * 1000);
      const [locked] = await db
        .update(users)
        .set({ lockedUntil })
        .where(eq(users.username, username))
        .returning({ id: users.id });
      await writeAudit(
        db,
        { actor: { userId: locked?.id ?? null, username, role: null }, ...base },
        { action: "auth.lockout", module: "auth", summary: `Locked after ${MAX_FAILURES} failed attempts` },
      );
      return { ok: false, message: "Too many failed attempts. Try again in 15 minutes." };
    }
    return { ok: false, message: GENERIC_ERROR };
  }
}
