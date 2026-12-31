import { countRows, getDb } from '../lib/db.ts';
import type { Pagination } from '../lib/pagination.ts';
import { escapeLike, pageOf } from './get-all-repos.ts';
import { PUBLIC_PROJECT_COLUMNS } from './project-columns.ts';

const MAX_TERMS = 8;
const MATCHES = `
  FROM projects_fts fts
  JOIN projects ON fts.rowid = projects.rowid
  WHERE projects_fts MATCH ? AND projects.visible = 1
`;

// Chinese, Japanese and Thai put no spaces between words, so the index keeps a whole phrase as one word.
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;
const IN_INDEX = 'projects.rowid IN (SELECT rowid FROM projects_fts WHERE projects_fts MATCH ?)';
// The same columns as the index has.
const IN_TEXT = `concat_ws(char(10), projects.repoName, projects.projectName, projects.description,
  projects.creatorName, projects.searchKeywords, NULLIF(projects.theme, 'default')) LIKE ? ESCAPE '\\'`;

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

// The WHERE part that finds one word, and a value for each `?` in it.
function findWord(word: string) {
  const prefix = buildFtsQuery([word]);
  if (!UNSPACED.test(word)) return { where: IN_INDEX, values: [prefix] };
  const patterns = formsOf(word).map((form) => `%${escapeLike(form)}%`);
  const where = `(${[IN_INDEX, ...patterns.map(() => IN_TEXT)].join(' OR ')})`;
  return { where, values: [prefix, ...patterns] };
}

// Reads the text of every project, as the index can't find a word in the middle of a phrase. Newest first.
function searchInPhrases(words: readonly string[], pagination: Pagination) {
  const found = words.map(findWord);
  const values = found.flatMap((word) => word.values);
  const matches = `FROM projects WHERE projects.visible = 1 AND ${found.map(({ where }) => where).join(' AND ')}`;
  const projects = getDb()
    .prepare(
      `SELECT ${PUBLIC_PROJECT_COLUMNS} ${matches} ORDER BY projects.createdAt DESC LIMIT ? OFFSET ?`,
    )
    .all(...values, pagination.limit, pagination.offset);
  // A first page with room left holds them all, so the texts are not read again to count.
  const hasAll = pagination.page === 1 && projects.length < pagination.limit;
  return pageOf(projects, pagination, hasAll ? projects.length : countRows(matches, ...values));
}

/** One page of the published projects whose name, description, maker and tags have every word of `queryText`,
 * best match first, or newest first when a word is in a language without spaces. */
export function searchProjects(queryText: string, pagination: Pagination) {
  const words = wordsOf(queryText);
  if (words.length === 0) return pageOf([], pagination, 0);
  if (words.some((word) => UNSPACED.test(word))) return searchInPhrases(words, pagination);
  const safeQuery = buildFtsQuery(words);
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
