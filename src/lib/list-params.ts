import { z } from "zod";

/**
 * Server-driven list state lives in the URL (blueprint 10.4): shareable,
 * survives refresh, and parsed with Zod so a hand-edited URL can never break a
 * query. Unknown or invalid values fall back to the defaults.
 */

export const PAGE_SIZES = [10, 25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 25;

export type RawSearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

const base = z.object({
  q: z.string().trim().max(100).catch(""),
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
  size: z.coerce
    .number()
    .refine((n): n is (typeof PAGE_SIZES)[number] => (PAGE_SIZES as readonly number[]).includes(n))
    .catch(DEFAULT_PAGE_SIZE),
});

export interface ListParams {
  q: string;
  page: number;
  size: number;
  offset: number;
  filters: Record<string, string>;
}

/** Parses q, page, size and a whitelist of filter keys, each limited to its allowed values. */
export function parseListParams(
  raw: RawSearchParams,
  filterDefs: Record<string, readonly string[]> = {},
): ListParams {
  const parsed = base.parse({ q: first(raw.q), page: first(raw.page), size: first(raw.size) });
  const filters: Record<string, string> = {};
  for (const [key, allowed] of Object.entries(filterDefs)) {
    const value = first(raw[key]);
    filters[key] = value && allowed.includes(value) ? value : "";
  }
  return {
    q: parsed.q,
    page: parsed.page,
    size: parsed.size,
    offset: (parsed.page - 1) * parsed.size,
    filters,
  };
}

/** Escapes LIKE wildcards so a search for "50%" cannot match everything. */
export function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export function totalPages(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / size));
}
