import { getDb, textOf } from '../lib/db.ts';
import { hashKey, isSameText } from '../lib/hash.ts';

/** Why a project's visibility could not change, with the HTTP status to answer. */
export class VisibilityError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'VisibilityError';
    this.status = status;
  }
}

/** Shows or hides a project on Planet, once its owner key matches the hash kept for it. Needs no GitHub call. */
export function toggleProjectVisibility(repoName: string, key: string, visible: boolean): void {
  const db = getDb();
  const row = db.prepare('SELECT hashedKey FROM projects WHERE repoName = ?').get(repoName);
  if (row === undefined) throw new VisibilityError(404, 'Project not found');
  const hashedKey = textOf(row, 'hashedKey');
  if (hashedKey === '' || !isSameText(hashKey(key), hashedKey)) {
    throw new VisibilityError(403, 'Invalid key — permission denied');
  }
  db.prepare('UPDATE projects SET visible = ? WHERE repoName = ?').run(visible ? 1 : 0, repoName);
}
