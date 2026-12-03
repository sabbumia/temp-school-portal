/**
 * Finds a Postgres unique violation (23505) anywhere in an error's cause chain
 * and returns the name of the constraint that was hit, so services can turn it
 * into a friendly field error instead of a generic failure.
 */
export function uniqueViolation(error: unknown): { constraint: string | null } | null {
  let e: unknown = error;
  for (let i = 0; i < 4 && e; i++) {
    if (typeof e === "object" && (e as { code?: unknown }).code === "23505") {
      const constraint = (e as { constraint?: unknown }).constraint;
      return { constraint: typeof constraint === "string" ? constraint : null };
    }
    e = (e as { cause?: unknown }).cause;
  }
  return null;
}
