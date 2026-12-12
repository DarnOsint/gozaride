/** Shared helpers for admin API routes. */
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Clamp ?limit= and ?page= query values to safe integers. */
export function paging(url: URL, defaultLimit = 50, maxLimit = 100): { limit: number; page: number; offset: number } {
  const rawLimit = Number(url.searchParams.get("limit") ?? defaultLimit);
  const rawPage = Number(url.searchParams.get("page") ?? 1);
  const limit = Number.isInteger(rawLimit) ? Math.min(Math.max(rawLimit, 1), maxLimit) : defaultLimit;
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  return { limit, page, offset: (page - 1) * limit };
}

/** A search term safe to use inside ILIKE: wildcards escaped, length capped. */
export function likeTerm(raw: string | null): string | null {
  const term = (raw ?? "").trim().slice(0, 100);
  if (!term) return null;
  return `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
