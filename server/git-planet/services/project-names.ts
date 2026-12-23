import { getDb } from '../lib/db.ts';
import { hashKey } from '../lib/hash.ts';

// A disk may take `Song` and `song` for the same folder, so they count as one name.
const hashOf = (repoName: string) => hashKey(repoName.toLowerCase());

/** Keeps the name of a project that is being deleted, so no new project gets it. */
export function keepNameTaken(repoName: string): void {
  getDb()
    .prepare('INSERT OR IGNORE INTO deleted_names (nameHash) VALUES (?)')
    .run(hashOf(repoName));
}

/** Whether a project has this name, or had it until it was deleted. */
export function isNameUsed(repoName: string): boolean {
  const db = getDb();
  const project = db.prepare('SELECT 1 FROM projects WHERE repoName = ?').get(repoName);
  const deleted = db
    .prepare('SELECT 1 FROM deleted_names WHERE nameHash = ?')
    .get(hashOf(repoName));
  return project !== undefined || deleted !== undefined;
}
