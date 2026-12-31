import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SQLOutputValue } from 'node:sqlite';
import {
  ACCOUNT_TABLES,
  DELETED_NAMES_TABLE,
  DROP_SEARCH_INDEX,
  FILL_SEARCH_INDEX,
  HIDDEN_PROJECTS_TABLE,
  PLAYLIST_TABLES,
  PROJECT_TABLES,
  SEARCH_INDEX,
  OPEN_OFFERS_TABLE,
  SENT_SAVES_TABLE,
} from './db-tables.ts';

/** Where the database is without SQLITE_PATH. */
export const DEFAULT_DATABASE = 'data/projects.sqlite';
const IN_MEMORY = ':memory:';

/** One row the database gives back, by column name. */
export type Row = Record<string, SQLOutputValue>;

/** Opens the database at `path` (or in memory for `:memory:`), and makes its tables the first time. */
export function openDatabase(path: string): DatabaseSync {
  if (path !== IN_MEMORY) mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA busy_timeout = 5000');
  db.exec(PROJECT_TABLES);
  db.exec(ACCOUNT_TABLES);
  db.exec(DELETED_NAMES_TABLE);
  db.exec(OPEN_OFFERS_TABLE);
  db.exec(SENT_SAVES_TABLE);
  db.exec(HIDDEN_PROJECTS_TABLE);
  db.exec(PLAYLIST_TABLES);
  db.exec(SEARCH_INDEX);
  indexTags(db);
  return db;
}

// The index of an older database has no tags, so it is made again from the projects.
function indexTags(db: DatabaseSync): void {
  const column = "SELECT 1 FROM pragma_table_info('projects_fts') WHERE name = 'theme'";
  if (db.prepare(column).get() !== undefined) return;
  runInTransaction(db, () => {
    db.exec(DROP_SEARCH_INDEX);
    db.exec(SEARCH_INDEX);
    db.exec(FILL_SEARCH_INDEX);
  });
}

let opened: DatabaseSync | undefined;

// Opened on first use, so a server with Planet off never makes the file.
/** Planet's database, at SQLITE_PATH (default `data/projects.sqlite`). */
export function getDb(): DatabaseSync {
  const path = process.env.SQLITE_PATH;
  opened ??= openDatabase(path === undefined || path === '' ? DEFAULT_DATABASE : path);
  return opened;
}

/** Runs `work` so that all its changes are kept together, or none of them when it throws. */
export function runInTransaction<Result>(db: DatabaseSync, work: () => Result): Result {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/** A number column of a row. The database gives back what was written, so another type means a broken table. */
export function numberOf(row: Row, column: string): number {
  const value = row[column];
  if (typeof value !== 'number') throw new Error(`Column ${column} is not a number`);
  return value;
}

/** How many rows a query finds, given its `FROM` and `WHERE`, and a value for each `?` in them. */
export function countRows(fromAndWhere: string, ...values: (string | number)[]): number {
  const row = getDb()
    .prepare(`SELECT count(*) AS total ${fromAndWhere}`)
    .get(...values);
  return numberOf(row ?? {}, 'total');
}

/** A text column of a row, like `numberOf`. */
export function textOf(row: Row, column: string): string {
  const value = row[column];
  if (typeof value !== 'string') throw new Error(`Column ${column} is not text`);
  return value;
}
