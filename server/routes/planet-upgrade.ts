import type { DatabaseSync } from 'node:sqlite';

function hasColumn(database: DatabaseSync, table: string, column: string): boolean {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all();
  return columns.some((row) => row.name === column);
}

// Before versions, each project kept one save file in its own row. That file becomes its version 1.
function moveFilesToVersions(database: DatabaseSync): void {
  database.exec('BEGIN');
  database.exec(`
    INSERT INTO versions (project_id, number, message, file, created)
      SELECT id, 1, '', file, created FROM projects;
    ALTER TABLE projects DROP COLUMN file;
  `);
  database.exec('COMMIT');
}

/** Brings a database made by an older server up to today's tables. Running it again changes nothing. */
export function upgradePlanetStore(database: DatabaseSync): void {
  if (hasColumn(database, 'projects', 'file')) moveFilesToVersions(database);
  if (!hasColumn(database, 'projects', 'remixed_from_version')) {
    database.exec('ALTER TABLE projects ADD COLUMN remixed_from_version INTEGER');
  }
}
