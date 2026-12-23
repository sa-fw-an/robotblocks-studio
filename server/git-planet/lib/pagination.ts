/** One page of a list: its number from 1, how many it holds, and how many come before it. */
export type Pagination = { page: number; limit: number; offset: number };

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 24;
const MAX_LIMIT = 50;
// Past this there is nothing to find, and the database can't count in numbers without end.
const MAX_PAGE = 10_000;

function parsePositiveInteger(value: unknown, fallback: number): number {
  if (typeof value !== 'string') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return parsed;
}

/** The page asked for by `?page=` and `?limit=`, with a default for each, and at most 50 a page. */
export function parsePagination(pageValue: unknown, limitValue: unknown): Pagination {
  const page = Math.min(parsePositiveInteger(pageValue, DEFAULT_PAGE), MAX_PAGE);
  const limit = Math.min(parsePositiveInteger(limitValue, DEFAULT_LIMIT), MAX_LIMIT);
  return { page, limit, offset: (page - 1) * limit };
}
