import { normaliseText } from "@/lib/validators";

/**
 * Trigram similarity, the same idea as Postgres pg_trgm (which backs the
 * database index): 0 means nothing in common, 1 means identical after
 * lower-casing. Used for the admission-time duplicate warning (blueprint 6.14),
 * and run in code so one query can check a whole import at once.
 */

function trigrams(text: string): Set<string> {
  const out = new Set<string>();
  for (const word of normaliseText(text).replace(/[^\p{L}\p{N} ]/gu, "").split(" ")) {
    if (!word) continue;
    const padded = `  ${word} `;
    for (let i = 0; i < padded.length - 2; i++) out.add(padded.slice(i, i + 3));
  }
  return out;
}

export function trigramSimilarity(a: string, b: string): number {
  const ta = trigrams(a);
  const tb = trigrams(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared++;
  return shared / (ta.size + tb.size - shared);
}
