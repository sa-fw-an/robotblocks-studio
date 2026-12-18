import { getDb, numberOf } from '../lib/db.ts';
import type { Pagination } from '../lib/pagination.ts';
import { pageOf } from './get-all-repos.ts';
import { PUBLIC_PROJECT_COLUMNS } from './project-columns.ts';

const MAX_TERMS = 8;
const PUBLIC_COLUMNS = PUBLIC_PROJECT_COLUMNS.map((column) => `p.${column}`).join(', ');
const MATCHES = `
  FROM projects_fts fts
  JOIN projects p ON fts.rowid = p.rowid
  WHERE projects_fts MATCH ? AND p.visible = 1
`;

// Each word becomes a quoted prefix, like "dru"*, so a word typed by a person is never read as a search command.
function buildFtsQuery(queryText: string): string {
  return queryText
    .trim()
    .split(/\s+/)
    .map((term) => term.replace(/[^\p{L}\p{N}_-]/gu, ''))
    .filter((term) => term !== '')
    .slice(0, MAX_TERMS)
    .map((term) => `"${term}"*`)
    .join(' ');
}

// Some odd inputs, like a lone hyphen, still break the search syntax; they find nothing instead of failing.
function isSearchSyntaxError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.message.includes('fts5') || error.message.includes('malformed'))
  );
}

/** One page of the published projects whose name, description or maker has every word of `queryText`, best match first. */
export function searchProjects(queryText: string, pagination: Pagination) {
  const safeQuery = buildFtsQuery(queryText);
  if (safeQuery === '') return pageOf([], pagination, 0);
  const db = getDb();
  try {
    const projects = db
      .prepare(`SELECT ${PUBLIC_COLUMNS} ${MATCHES} ORDER BY rank LIMIT ? OFFSET ?`)
      .all(safeQuery, pagination.limit, pagination.offset);
    const countRow = db.prepare(`SELECT count(*) AS total ${MATCHES}`).get(safeQuery);
    return pageOf(projects, pagination, countRow === undefined ? 0 : numberOf(countRow, 'total'));
  } catch (error) {
    if (isSearchSyntaxError(error)) return pageOf([], pagination, 0);
    throw error;
  }
}
