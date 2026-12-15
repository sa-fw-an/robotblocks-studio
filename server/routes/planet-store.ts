import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SQLOutputValue } from 'node:sqlite';
import type { Entry } from './planet-input.ts';

const DATABASE_FILE = 'planet.sqlite';
/** How many projects one page of the list holds. */
export const PAGE_SIZE = 12;

// `tags` is a JSON list of words. `file` is the save file's bytes. `remixed_from` is the id of the project this one was remixed from.
const TABLES = `
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    tags TEXT NOT NULL,
    file BLOB NOT NULL,
    thumbnail TEXT,
    owner_key_hash TEXT NOT NULL,
    remixed_from TEXT,
    hidden INTEGER NOT NULL DEFAULT 0,
    created TEXT NOT NULL,
    updated TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS reports (
    project_id TEXT NOT NULL,
    reporter_hash TEXT NOT NULL,
    PRIMARY KEY (project_id, reporter_hash)
  );
  CREATE TABLE IF NOT EXISTS secrets (
    name TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`;

// What the list and one project share. `remixes` counts the remixes others can see.
const SUMMARY_COLUMNS = `
  id, title, description, tags, thumbnail, created, updated, remixed_from,
  (SELECT COUNT(*) FROM projects AS remix
    WHERE remix.remixed_from = projects.id AND remix.hidden = 0) AS remixes
`;

/** A shared project as the list shows it, without the project itself. */
export type Summary = {
  id: string;
  title: string;
  description: string;
  tags: string[];
  thumbnail: string | null;
  created: string;
  updated: string;
  remixedFrom: string | null;
  remixes: number;
};

/** What one list page asks for: words to find, a tag, the order, and the page from 1. */
export type ListQuery = { text: string; tag: string; order: 'newest' | 'remixed'; page: number };

type Row = Record<string, SQLOutputValue>;

/** Opens the database in the data folder, and makes its tables the first time. */
export function openPlanetStore(dataDir: string): DatabaseSync {
  mkdirSync(dataDir, { recursive: true });
  const database = new DatabaseSync(join(dataDir, DATABASE_FILE));
  database.exec(TABLES);
  return database;
}

// The database gives back what was written, so a wrong type means the table is broken: that is the server's error.
function textOf(row: Row, column: string): string {
  const value = row[column];
  if (typeof value !== 'string') throw new Error(`Planet column ${column} is not text`);
  return value;
}

function textOrNull(row: Row, column: string): string | null {
  return row[column] === null ? null : textOf(row, column);
}

function readTagList(text: string): string[] {
  const tags: unknown = JSON.parse(text);
  if (!Array.isArray(tags)) throw new Error('Planet tags are not a list');
  return tags.filter((tag): tag is string => typeof tag === 'string');
}

function toSummary(row: Row): Summary {
  return {
    id: textOf(row, 'id'),
    title: textOf(row, 'title'),
    description: textOf(row, 'description'),
    tags: readTagList(textOf(row, 'tags')),
    thumbnail: textOrNull(row, 'thumbnail'),
    created: textOf(row, 'created'),
    updated: textOf(row, 'updated'),
    remixedFrom: textOrNull(row, 'remixed_from'),
    remixes: Number(row.remixes),
  };
}

/** How many bytes the shared save files and pictures take, all together. */
export function storedBytes(database: DatabaseSync): number {
  const row = database
    .prepare(
      'SELECT COALESCE(SUM(LENGTH(file) + COALESCE(LENGTH(thumbnail), 0)), 0) AS bytes FROM projects',
    )
    .get();
  return Number(row?.bytes);
}

/** How many bytes one project's save file and picture take, or 0 when there is no such project. */
export function projectBytes(database: DatabaseSync, id: string): number {
  const row = database
    .prepare(
      'SELECT LENGTH(file) + COALESCE(LENGTH(thumbnail), 0) AS bytes FROM projects WHERE id = ?',
    )
    .get(id);
  return row === undefined ? 0 : Number(row.bytes);
}

/** The secret that hashes who reported. The first time, `newSecret` is kept; after that, the kept one is given back. */
export function keepReportSecret(database: DatabaseSync, newSecret: string): string {
  database
    .prepare("INSERT OR IGNORE INTO secrets (name, value) VALUES ('report', ?)")
    .run(newSecret);
  const row = database.prepare("SELECT value FROM secrets WHERE name = 'report'").get();
  if (row === undefined) throw new Error('Planet has no report secret');
  return textOf(row, 'value');
}

/** Adds a newly published project. */
export function addProject(
  database: DatabaseSync,
  added: {
    id: string;
    entry: Entry;
    ownerKeyHash: string;
    remixedFrom: string | null;
    now: string;
  },
): void {
  const { entry } = added;
  database
    .prepare(
      `INSERT INTO projects (id, title, description, tags, file, thumbnail, owner_key_hash, remixed_from, created, updated)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      added.id,
      entry.title,
      entry.description,
      JSON.stringify(entry.tags),
      entry.file,
      entry.thumbnail,
      added.ownerKeyHash,
      added.remixedFrom,
      added.now,
      added.now,
    );
}

// `%` and `_` mean "anything" to LIKE, so typed ones are marked to mean only themselves.
function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (mark) => `\\${mark}`)}%`;
}

/** One page of the projects others can see, newest or most remixed first. Gives one more than a page, so the caller knows if there is a next. */
export function listProjects(database: DatabaseSync, query: ListQuery): Summary[] {
  const order = query.order === 'remixed' ? 'remixes DESC, created DESC' : 'created DESC';
  const rows = database
    .prepare(
      `SELECT ${SUMMARY_COLUMNS} FROM projects
       WHERE hidden = 0
         AND (? = '' OR title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\')
         AND (? = '' OR EXISTS (SELECT 1 FROM json_each(projects.tags) WHERE value = ?))
       ORDER BY ${order}, rowid DESC
       LIMIT ? OFFSET ?`,
    )
    .all(
      query.text,
      likePattern(query.text),
      likePattern(query.text),
      query.tag,
      query.tag,
      PAGE_SIZE + 1,
      (query.page - 1) * PAGE_SIZE,
    );
  return rows.map(toSummary);
}

/** A project others can see, with its save file, or undefined when there is none or it is hidden. */
export function findVisibleProject(
  database: DatabaseSync,
  id: string,
): { summary: Summary; file: Uint8Array } | undefined {
  const row = database
    .prepare(`SELECT ${SUMMARY_COLUMNS}, file FROM projects WHERE id = ? AND hidden = 0`)
    .get(id);
  if (row === undefined) return undefined;
  const file = row.file;
  if (!(file instanceof Uint8Array)) throw new Error('Planet column file is not bytes');
  return { summary: toSummary(row), file };
}

/** True when others can see this project. Reads only its id, never its save file. */
export function isVisibleProject(database: DatabaseSync, id: string): boolean {
  return (
    database.prepare('SELECT id FROM projects WHERE id = ? AND hidden = 0').get(id) !== undefined
  );
}

/** The hash of a project's owner key, hidden or not, or undefined when there is no such project. */
export function findOwnerKeyHash(database: DatabaseSync, id: string): string | undefined {
  const row = database.prepare('SELECT owner_key_hash FROM projects WHERE id = ?').get(id);
  return row === undefined ? undefined : textOf(row, 'owner_key_hash');
}

/** Puts a new title, description, tags, save file and thumbnail in place of the old ones. */
export function updateProject(database: DatabaseSync, id: string, entry: Entry, now: string): void {
  database
    .prepare(
      `UPDATE projects SET title = ?, description = ?, tags = ?, file = ?, thumbnail = ?, updated = ?
       WHERE id = ?`,
    )
    .run(
      entry.title,
      entry.description,
      JSON.stringify(entry.tags),
      entry.file,
      entry.thumbnail,
      now,
      id,
    );
}

/** Removes a project and its reports. Its remixes stay. */
export function deleteProject(database: DatabaseSync, id: string): void {
  database.prepare('DELETE FROM reports WHERE project_id = ?').run(id);
  database.prepare('DELETE FROM projects WHERE id = ?').run(id);
}

/** Counts one report from this reporter, once per reporter, and gives back how many reporters there are now. */
export function addReport(database: DatabaseSync, id: string, reporterHash: string): number {
  database
    .prepare('INSERT OR IGNORE INTO reports (project_id, reporter_hash) VALUES (?, ?)')
    .run(id, reporterHash);
  const row = database
    .prepare('SELECT COUNT(*) AS reports FROM reports WHERE project_id = ?')
    .get(id);
  return Number(row?.reports);
}

/** Hides a project from everyone, or shows it again, and says if there was such a project. Showing it clears its reports, so a fresh count starts. */
export function setHidden(database: DatabaseSync, id: string, isHidden: boolean): boolean {
  const changes = database
    .prepare('UPDATE projects SET hidden = ? WHERE id = ?')
    .run(isHidden ? 1 : 0, id).changes;
  if (!isHidden) database.prepare('DELETE FROM reports WHERE project_id = ?').run(id);
  return Number(changes) > 0;
}
