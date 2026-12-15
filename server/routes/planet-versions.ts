import type { DatabaseSync } from 'node:sqlite';
import { bytesOf, textOf } from './planet-store.ts';
import type { Row } from './planet-store.ts';

/** One saved version of a project, without its save file: its number from 1, its message and when it was saved. */
export type VersionSummary = { number: number; message: string; created: string };

/** A version saved with Save this moment: its message, its save file and a new picture. */
export type Moment = { message: string; file: Uint8Array; thumbnail: string | null };

function toVersionSummary(row: Row): VersionSummary {
  return {
    number: Number(row.number),
    message: textOf(row, 'message'),
    created: textOf(row, 'created'),
  };
}

/** Adds a project's next version, and makes its picture the project's. Gives back the new version's number. */
export function addVersion(
  database: DatabaseSync,
  id: string,
  moment: Moment,
  now: string,
): number {
  const row = database
    .prepare('SELECT COALESCE(MAX(number), 0) + 1 AS next FROM versions WHERE project_id = ?')
    .get(id);
  const number = Number(row?.next);
  database
    .prepare(
      'INSERT INTO versions (project_id, number, message, file, created) VALUES (?, ?, ?, ?, ?)',
    )
    .run(id, number, moment.message, moment.file, now);
  database
    .prepare('UPDATE projects SET thumbnail = ?, updated = ? WHERE id = ?')
    .run(moment.thumbnail, now, id);
  return number;
}

/** Every version of a project, newest first, without their save files. */
export function listVersions(database: DatabaseSync, id: string): VersionSummary[] {
  const rows = database
    .prepare(
      'SELECT number, message, created FROM versions WHERE project_id = ? ORDER BY number DESC',
    )
    .all(id);
  return rows.map(toVersionSummary);
}

/** One version of a project, with its save file, or undefined when there is no such version. */
export function findVersion(
  database: DatabaseSync,
  id: string,
  number: number,
): { version: VersionSummary; file: Uint8Array } | undefined {
  const row = database
    .prepare(
      'SELECT number, message, created, file FROM versions WHERE project_id = ? AND number = ?',
    )
    .get(id, number);
  if (row === undefined) return undefined;
  return { version: toVersionSummary(row), file: bytesOf(row, 'file') };
}

/** True when the project has a version with this number. Reads only its number, never its save file. */
export function hasVersion(database: DatabaseSync, id: string, number: number): boolean {
  const row = database
    .prepare('SELECT number FROM versions WHERE project_id = ? AND number = ?')
    .get(id, number);
  return row !== undefined;
}
