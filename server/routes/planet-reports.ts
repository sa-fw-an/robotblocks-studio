import type { DatabaseSync } from 'node:sqlite';
import { textOf } from './planet-store.ts';

/** The secret that hashes who reported. The first time, `newSecret` is kept; after that, the kept one is given back. */
export function keepReportSecret(database: DatabaseSync, newSecret: string): string {
  database
    .prepare("INSERT OR IGNORE INTO secrets (name, value) VALUES ('report', ?)")
    .run(newSecret);
  const row = database.prepare("SELECT value FROM secrets WHERE name = 'report'").get();
  if (row === undefined) throw new Error('Planet has no report secret');
  return textOf(row, 'value');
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
