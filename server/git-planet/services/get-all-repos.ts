import { getDb, numberOf } from '../lib/db.ts';
import type { Row } from '../lib/db.ts';
import type { Pagination } from '../lib/pagination.ts';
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
function readPage(which: string, params: string[], pagination: Pagination) {
  const db = getDb();
  const projects = db
    .prepare(`SELECT ${PUBLIC_PROJECT_COLUMNS} FROM projects ${which} LIMIT ? OFFSET ?`)
    .all(...params, pagination.limit, pagination.offset);
  const countRow = db.prepare(`SELECT count(*) AS total FROM projects ${which}`).get(...params);
  return pageOf(projects, pagination, countRow === undefined ? 0 : numberOf(countRow, 'total'));
}

/** One page of the published projects, newest first or by `sort`, with only those tagged `topic` when given. */
export function getAllRepositories(pagination: Pagination, sort = 'createdAt', topic?: string) {
  let where = 'WHERE visible = 1';
  const params: string[] = [];
  if (topic !== undefined && topic !== '') {
    // theme is a list split by commas: the commas around it find a whole tag, never part of one.
    where += ` AND LOWER(',' || COALESCE(theme, '') || ',') LIKE ? ESCAPE '\\'`;
    params.push(`%,${escapeLike(topic.trim().toLowerCase())},%`);
  }
  const orderBy = ALLOWED_SORTS.includes(sort) ? sort : 'createdAt';
  const direction = orderBy === 'projectName' ? 'ASC' : 'DESC';
  return readPage(`${where} ORDER BY ${orderBy} ${direction}`, params, pagination);
}

/** One page of the published projects of the account named `username`, newest first. */
export function getMakerProjects(username: string, pagination: Pagination) {
  // The + keeps SQLite from going through every visible project: it finds the maker's few by name instead.
  const which = `WHERE +visible = 1 AND repoName IN (
    SELECT repoName FROM project_owners JOIN accounts ON accounts.id = accountId WHERE username = ?
  ) ORDER BY createdAt DESC`;
  return readPage(which, [username], pagination);
}
