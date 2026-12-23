import { getDb, numberOf } from '../lib/db.ts';

/** A project's owner: their account, and the project it was remixed from (empty when it is their own). */
export type NewOwner = { repoName: string; accountId: number; remixedFrom: string };

/** The account a project belongs to, or undefined for one from before accounts that nobody claimed yet. */
export function ownerOf(repoName: string): number | undefined {
  const row = getDb()
    .prepare('SELECT accountId FROM project_owners WHERE repoName = ?')
    .get(repoName);
  return row === undefined ? undefined : numberOf(row, 'accountId');
}

/** Says whose a project is. False when it has an owner already, who stays. */
export function setOwner({ repoName, accountId, remixedFrom }: NewOwner): boolean {
  const added = getDb()
    .prepare(
      'INSERT OR IGNORE INTO project_owners (repoName, accountId, remixedFrom) VALUES (?, ?, ?)',
    )
    .run(repoName, accountId, remixedFrom);
  return added.changes > 0;
}
