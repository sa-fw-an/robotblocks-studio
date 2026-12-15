import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SQLOutputValue } from 'node:sqlite';
import type { Entry } from './planet-input.ts';
import { upgradePlanetStore } from './planet-upgrade.ts';

const DATABASE_FILE = 'planet.sqlite';
/** How many projects one page of the list holds. */
export const PAGE_SIZE = 12;

// `tags` is a JSON list of words. `remixed_from` is the id of the project this one was remixed from,
// and `remixed_from_version` the number of its version. Each saved version keeps its own save file.
const TABLES = `
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    tags TEXT NOT NULL,
    thumbnail TEXT,
    owner_key_hash TEXT NOT NULL,
    remixed_from TEXT,
    remixed_from_version INTEGER,
    hidden INTEGER NOT NULL DEFAULT 0,
    created TEXT NOT NULL,
    updated TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS versions (
    project_id TEXT NOT NULL,
    number INTEGER NOT NULL,
    message TEXT NOT NULL,
    file BLOB NOT NULL,
    created TEXT NOT NULL,
    PRIMARY KEY (project_id, number)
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

// What the list and one project share. `remixes` counts the remixes others can see, and the
// title of the project it was remixed from shows only while others can see that one.
const SUMMARY_COLUMNS = `
  id, title, description, tags, thumbnail, created, updated, remixed_from, remixed_from_version,
  (SELECT COUNT(*) FROM projects AS remix
    WHERE remix.remixed_from = projects.id AND remix.hidden = 0) AS remixes,
  (SELECT title FROM projects AS source
    WHERE source.id = projects.remixed_from AND source.hidden = 0) AS remixed_from_title,
  (SELECT COUNT(*) FROM versions WHERE versions.project_id = projects.id) AS versions
`;

// The newest version's save file of the project in the row.
const NEWEST_FILE = `
  (SELECT file FROM versions WHERE versions.project_id = projects.id
    ORDER BY number DESC LIMIT 1)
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
  remixedFromVersion: number | null;
  remixedFromTitle: string | null;
  remixes: number;
  versions: number;
};

/** What one list page asks for: words to find, a tag, the order, and the page from 1. */
export type ListQuery = { text: string; tag: string; order: 'newest' | 'remixed'; page: number };

/** One row the database gives back, by column name. */
export type Row = Record<string, SQLOutputValue>;

/** Opens the database in the data folder, and makes its tables the first time. */
export function openPlanetStore(dataDir: string): DatabaseSync {
  mkdirSync(dataDir, { recursive: true });
  const database = new DatabaseSync(join(dataDir, DATABASE_FILE));
  database.exec(TABLES);
  upgradePlanetStore(database);
  return database;
}

/** A text column of a row. The database gives back what was written, so a wrong type means the table is broken: that is the server's error. */
export function textOf(row: Row, column: string): string {
  const value = row[column];
  if (typeof value !== 'string') throw new Error(`Planet column ${column} is not text`);
  return value;
}

function textOrNull(row: Row, column: string): string | null {
  return row[column] === null ? null : textOf(row, column);
}

function numberOrNull(row: Row, column: string): number | null {
  return row[column] === null ? null : Number(row[column]);
}

/** A bytes column of a row, like a save file. */
export function bytesOf(row: Row, column: string): Uint8Array {
  const value = row[column];
  if (!(value instanceof Uint8Array)) throw new Error(`Planet column ${column} is not bytes`);
  return value;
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
    remixedFromVersion: numberOrNull(row, 'remixed_from_version'),
    remixedFromTitle: textOrNull(row, 'remixed_from_title'),
    remixes: Number(row.remixes),
    versions: Number(row.versions),
  };
}

/** How many bytes the shared save files of every version and the pictures take, all together. */
export function storedBytes(database: DatabaseSync): number {
  const row = database
    .prepare(
      `SELECT
        (SELECT COALESCE(SUM(LENGTH(file)), 0) FROM versions) +
        (SELECT COALESCE(SUM(LENGTH(thumbnail)), 0) FROM projects) AS bytes`,
    )
    .get();
  return Number(row?.bytes);
}

/** How many bytes one project's newest save file and its picture take, or 0 when there is no such project. */
export function projectBytes(database: DatabaseSync, id: string): number {
  const row = database
    .prepare(
      `SELECT LENGTH(${NEWEST_FILE}) + COALESCE(LENGTH(thumbnail), 0) AS bytes
       FROM projects WHERE id = ?`,
    )
    .get(id);
  return row === undefined ? 0 : Number(row.bytes);
}

/** Where a remix came from: the project's id and the number of its version. */
export type RemixSource = { id: string; version: number };

/** Adds a newly published project, with its save file as version 1. */
export function addProject(
  database: DatabaseSync,
  added: {
    id: string;
    entry: Entry;
    ownerKeyHash: string;
    remixedFrom: RemixSource | null;
    now: string;
  },
): void {
  const { entry } = added;
  database
    .prepare(
      `INSERT INTO projects (id, title, description, tags, thumbnail, owner_key_hash,
         remixed_from, remixed_from_version, created, updated)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      added.id,
      entry.title,
      entry.description,
      JSON.stringify(entry.tags),
      entry.thumbnail,
      added.ownerKeyHash,
      added.remixedFrom?.id ?? null,
      added.remixedFrom?.version ?? null,
      added.now,
      added.now,
    );
  database
    .prepare(
      "INSERT INTO versions (project_id, number, message, file, created) VALUES (?, 1, '', ?, ?)",
    )
    .run(added.id, entry.file, added.now);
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
    .prepare(
      `SELECT ${SUMMARY_COLUMNS}, ${NEWEST_FILE} AS file FROM projects WHERE id = ? AND hidden = 0`,
    )
    .get(id);
  if (row === undefined) return undefined;
  return { summary: toSummary(row), file: bytesOf(row, 'file') };
}

/** A project others can see, without its save file, or undefined when there is none or it is hidden. */
export function findVisibleSummary(database: DatabaseSync, id: string): Summary | undefined {
  const row = database
    .prepare(`SELECT ${SUMMARY_COLUMNS} FROM projects WHERE id = ? AND hidden = 0`)
    .get(id);
  return row === undefined ? undefined : toSummary(row);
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

/** Puts a new title, description, tags and thumbnail in place of the old ones, and the save file in place of the newest version's. */
export function updateProject(database: DatabaseSync, id: string, entry: Entry, now: string): void {
  database
    .prepare(
      `UPDATE projects SET title = ?, description = ?, tags = ?, thumbnail = ?, updated = ?
       WHERE id = ?`,
    )
    .run(entry.title, entry.description, JSON.stringify(entry.tags), entry.thumbnail, now, id);
  database
    .prepare(
      `UPDATE versions SET file = ? WHERE project_id = ?
       AND number = (SELECT MAX(number) FROM versions WHERE project_id = ?)`,
    )
    .run(entry.file, id, id);
}

/** Removes a project, its versions and its reports. Its remixes stay. */
export function deleteProject(database: DatabaseSync, id: string): void {
  database.prepare('DELETE FROM reports WHERE project_id = ?').run(id);
  database.prepare('DELETE FROM versions WHERE project_id = ?').run(id);
  database.prepare('DELETE FROM projects WHERE id = ?').run(id);
}
