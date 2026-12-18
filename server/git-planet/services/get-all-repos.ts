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
  const db = getDb();
  const projects = db
    .prepare(
      `SELECT ${PUBLIC_PROJECT_COLUMNS.join(', ')} FROM projects ${where} ORDER BY ${orderBy} ${direction} LIMIT ? OFFSET ?`,
    )
    .all(...params, pagination.limit, pagination.offset);
  const countRow = db.prepare(`SELECT count(*) AS total FROM projects ${where}`).get(...params);
  return pageOf(projects, pagination, countRow === undefined ? 0 : numberOf(countRow, 'total'));
}
