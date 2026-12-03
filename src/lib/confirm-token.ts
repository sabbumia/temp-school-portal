import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Confirmation tokens for the dry-run-then-confirm pattern (blueprint 10.5).
 * The token binds the action, the user and the exact content that was checked,
 * and expires. It is stateless: nothing is stored, and a changed file or a
 * different user can never reuse it. The secret is passed in by the caller.
 */

export const CONFIRM_TOKEN_TTL_MS = 30 * 60 * 1000;

function sign(secret: string, kind: string, userId: string, payload: string, expires: number): string {
  const digest = createHash("sha256").update(payload).digest("hex");
  return createHmac("sha256", secret).update([kind, userId, digest, expires].join("|")).digest("hex");
}

export function issueConfirmToken(
  secret: string,
  kind: string,
  userId: string,
  payload: string,
  now = Date.now(),
): string {
  const expires = now + CONFIRM_TOKEN_TTL_MS;
  return `${expires}.${sign(secret, kind, userId, payload, expires)}`;
}

export function verifyConfirmToken(
  secret: string,
  token: string,
  kind: string,
  userId: string,
  payload: string,
  now = Date.now(),
): boolean {
  const [expiresText, mac] = token.split(".");
  const expires = Number(expiresText);
  if (!mac || !Number.isFinite(expires) || expires < now) return false;
  const expected = Buffer.from(sign(secret, kind, userId, payload, expires), "hex");
  const given = Buffer.from(mac, "hex");
  return expected.length === given.length && timingSafeEqual(expected, given);
}
