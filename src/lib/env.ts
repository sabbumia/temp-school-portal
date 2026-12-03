import { z } from "zod";

/**
 * Validated environment. Imported by server code only (and by CLI scripts).
 * A missing or malformed secret fails at startup, not on a user request.
 * Storage settings prefer STORAGE_* names and fall back to AWS_* names
 * (Vercel reserves AWS_* on its own runtime, so use STORAGE_* there).
 */
if (typeof window !== "undefined") {
  throw new Error("env.ts must never be imported in the browser");
}

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  DATABASE_URL: z.url(),
  DATABASE_URL_UNPOOLED: z.url().optional(),

  STORAGE_ENDPOINT: z.url(),
  STORAGE_ACCESS_KEY_ID: z.string().min(8),
  STORAGE_SECRET_ACCESS_KEY: z.string().min(16),
  STORAGE_REGION: z.string().min(2),
  STORAGE_BUCKET_PRIVATE: z.string().min(3),

  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  NEXT_PUBLIC_APP_URL: z.url(),
  CRON_SECRET: z.string().min(24),

  ADMIN_BOOTSTRAP_USERNAME: z.string().min(3).optional(),
  ADMIN_BOOTSTRAP_NAME: z.string().min(2).optional(),
  ADMIN_BOOTSTRAP_PASSWORD: z.string().min(12).optional(),
});

function load() {
  const e = process.env;
  const parsed = schema.safeParse({
    ...e,
    STORAGE_ENDPOINT: e.STORAGE_ENDPOINT ?? e.AWS_ENDPOINT_URL_S3,
    STORAGE_ACCESS_KEY_ID: e.STORAGE_ACCESS_KEY_ID ?? e.AWS_ACCESS_KEY_ID,
    STORAGE_SECRET_ACCESS_KEY:
      e.STORAGE_SECRET_ACCESS_KEY ?? e.AWS_SECRET_ACCESS_KEY,
    STORAGE_REGION: e.STORAGE_REGION ?? e.AWS_REGION,
  });
  if (!parsed.success) {
    const lines = parsed.error.issues.map(
      (i) => `  - ${i.path.join(".")}: ${i.message}`,
    );
    throw new Error(`Invalid environment configuration:\n${lines.join("\n")}`);
  }
  return parsed.data;
}

export const env = load();
export type Env = typeof env;
