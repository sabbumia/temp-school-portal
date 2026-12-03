import { z } from "zod";

/**
 * Password rules (blueprint 8.1): staff min 12, students min 8, block the most
 * common passwords, no forced composition rules.
 */
export const MIN_LENGTH = { staff: 12, student: 8 } as const;
export const MAX_LENGTH = 128;

// Short list of the most common passwords; compared case-insensitively.
const COMMON = new Set(
  [
    "password", "password1", "password123", "passw0rd", "123456", "1234567",
    "12345678", "123456789", "1234567890", "12345678910", "qwerty", "qwerty123",
    "qwertyuiop", "abc123", "abcd1234", "111111", "000000", "iloveyou",
    "admin", "admin123", "administrator", "welcome", "welcome1", "letmein",
    "monkey", "dragon", "football", "sunshine", "princess", "login", "master",
    "school", "school123", "student", "student123", "teacher", "teacher123",
    "bangladesh", "dhaka123", "changeme", "default", "test1234", "11111111",
    "00000000", "123123123", "987654321", "1q2w3e4r", "asdfghjkl", "zxcvbnm",
  ].map((s) => s.toLowerCase()),
);

export type PasswordKind = keyof typeof MIN_LENGTH;

/** Returns an error message, or null when the password is acceptable. */
export function checkPassword(
  password: string,
  kind: PasswordKind,
  username?: string,
): string | null {
  const min = MIN_LENGTH[kind];
  if (password.length < min) return `Password must be at least ${min} characters.`;
  if (password.length > MAX_LENGTH) return `Password must be at most ${MAX_LENGTH} characters.`;
  const lower = password.toLowerCase();
  if (COMMON.has(lower)) return "That password is too common. Choose another.";
  if (/^(.)\1+$/.test(password)) return "Password cannot be one repeated character.";
  if (username && username.length >= 3 && lower.includes(username.toLowerCase())) {
    return "Password cannot contain your username.";
  }
  return null;
}

export function passwordSchema(kind: PasswordKind, username?: string) {
  return z
    .string()
    .max(MAX_LENGTH)
    .superRefine((value, ctx) => {
      const msg = checkPassword(value, kind, username);
      if (msg) ctx.addIssue({ code: "custom", message: msg });
    });
}

/** Alphabet without look-alike characters (no 0/O, 1/l/I). */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

/** Random initial password (10 chars), shown once on the credential slip. */
export function generateTemporaryPassword(length = 10): string {
  const out: string[] = [];
  const limit = 256 - (256 % ALPHABET.length); // rejection sampling: no modulo bias
  while (out.length < length) {
    const bytes = new Uint8Array(length * 2);
    crypto.getRandomValues(bytes);
    for (const b of bytes) {
      if (b < limit && out.length < length) out.push(ALPHABET[b % ALPHABET.length]);
    }
  }
  return out.join("");
}
