import { countRows, getDb } from '../lib/db.ts';
import type { Pagination } from '../lib/pagination.ts';
import { pageOf } from './get-all-repos.ts';
import { PUBLIC_PROJECT_COLUMNS } from './project-columns.ts';

const MAX_TERMS = 8;
const MATCHES = `
  FROM projects_fts fts
  JOIN projects ON fts.rowid = projects.rowid
  WHERE projects_fts MATCH ? AND projects.visible = 1
`;

// The words to look for. Vowel signs are marks (\p{M}), and a joiner (\p{Join_Control}) can stand inside a word.
function wordsOf(queryText: string): string[] {
  return queryText
    .trim()
    .split(/\s+/)
    .map((term) => term.replace(/[^\p{L}\p{N}\p{M}\p{Join_Control}_-]/gu, ''))
    .filter((term) => /[\p{L}\p{N}]/u.test(term))
    .slice(0, MAX_TERMS);
}

// The ways a word may be saved: as typed, or with each accent inside its letter (NFC) or after it (NFD).
function formsOf(word: string): string[] {
  return [...new Set([word, word.normalize('NFC'), word.normalize('NFD')])];
}

// Each word becomes a quoted prefix, like "dru"*, so a word typed by a person is never read as a search command.
function buildFtsQuery(words: readonly string[]): string {
  return words
    .map((word) => formsOf(word).map((form) => `"${form}"*`))
    .map((prefixes) => `(${prefixes.join(' OR ')})`)
    .join(' AND ');
}

// Some odd inputs, like a lone hyphen, still break the search syntax; they find nothing instead of failing.
function isSearchSyntaxError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.message.includes('fts5') || error.message.includes('malformed'))
  );
}

/** One page of the published projects whose name, description, maker and tags have every word of `queryText`, best match first. */
export function searchProjects(queryText: string, pagination: Pagination) {
  const safeQuery = buildFtsQuery(wordsOf(queryText));
  if (safeQuery === '') return pageOf([], pagination, 0);
  try {
    const projects = getDb()
      .prepare(`SELECT ${PUBLIC_PROJECT_COLUMNS} ${MATCHES} ORDER BY rank LIMIT ? OFFSET ?`)
      .all(safeQuery, pagination.limit, pagination.offset);
    return pageOf(projects, pagination, countRows(MATCHES, safeQuery));
  } catch (error) {
    if (isSearchSyntaxError(error)) return pageOf([], pagination, 0);
    throw error;
  }
}
