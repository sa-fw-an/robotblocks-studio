import { getDb, numberOf } from '../lib/db.ts';
import type { Row } from '../lib/db.ts';
import type { Pagination } from '../lib/pagination.ts';
import { getTagCounts } from './count-tags.ts';
import { PUBLIC_PROJECT_COLUMNS } from './project-columns.ts';

// Only these columns may follow ORDER BY: the sort comes from the caller.
const ALLOWED_SORTS = ['createdAt', 'likes', 'downloads', 'projectName'];

const escapeLike = (value: string): string => value.replace(/[\\%_]/g, (match) => `\\${match}`);

/** One page of a list, with how many there are in all. */
export function pageOf(data: Row[], pagination: Pagination, total: number) {
  const { page, limit } = pagination;
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

// `which` is the WHERE and ORDER BY, and `params` what stands for each `?` in it.
function readRows(which: string, params: string[], { limit, offset }: Pagination): Row[] {
  return getDb()
    .prepare(`SELECT ${PUBLIC_PROJECT_COLUMNS} FROM projects ${which} LIMIT ? OFFSET ?`)
    .all(...params, limit, offset);
}

function countRows(where: string, params: string[]): number {
  const row = getDb()
    .prepare(`SELECT count(*) AS total FROM projects ${where}`)
    .get(...params);
  return row === undefined ? 0 : numberOf(row, 'total');
}

/** One page of the published projects, newest first or by `sort`, with only those tagged `topic` when given. */
export function getAllRepositories(pagination: Pagination, sort = 'createdAt', topic = '') {
  const column = ALLOWED_SORTS.includes(sort) ? sort : 'createdAt';
  const orderBy = `ORDER BY ${column} ${column === 'projectName' ? 'ASC' : 'DESC'}`;
  if (topic === '') {
    const where = 'WHERE visible = 1';
    return pageOf(
      readRows(`${where} ${orderBy}`, [], pagination),
      pagination,
      countRows(where, []),
    );
  }
  const tag = topic.trim().toLowerCase();
  // theme is a list split by commas: the commas around it find a whole tag, never part of one.
  const which = `WHERE visible = 1
    AND LOWER(',' || COALESCE(theme, '') || ',') LIKE ? ESCAPE '\\' ${orderBy}`;
  const projects = readRows(which, [`%,${escapeLike(tag)},%`], pagination);
  // The page stops at its last project, but counting would go through them all, so the kept count serves.
  return pageOf(projects, pagination, getTagCounts().get(tag) ?? 0);
}

/** One page of the published projects of the account named `username`, newest first. */
export function getMakerProjects(username: string, pagination: Pagination) {
  // The + keeps SQLite from going through every visible project: it finds the maker's few by name instead.
  const where = `WHERE +visible = 1 AND repoName IN (
    SELECT repoName FROM project_owners JOIN accounts ON accounts.id = accountId WHERE username = ?
  )`;
  const projects = readRows(`${where} ORDER BY createdAt DESC`, [username], pagination);
  return pageOf(projects, pagination, countRows(where, [username]));
}
