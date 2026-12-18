import { getDb } from '../lib/db.ts';
import { PUBLIC_PROJECT_COLUMNS } from './project-columns.ts';

/** One published project's public columns, or null when there is none or it is hidden. */
export function getProjectDetails(repoName: string) {
  const query = `SELECT ${PUBLIC_PROJECT_COLUMNS.join(', ')} FROM projects WHERE repoName = ? AND visible = 1`;
  return getDb().prepare(query).get(repoName) ?? null;
}
