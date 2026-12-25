import { getDb, runInTransaction } from '../lib/db.ts';

/** True when whoever runs the server hid this project. Then its owner can't share it. */
export function isHiddenHere(repoName: string): boolean {
  return (
    getDb().prepare('SELECT 1 FROM hidden_projects WHERE repoName = ?').get(repoName) !== undefined
  );
}

function setVisible(repoName: string, visible: boolean): void {
  getDb()
    .prepare('UPDATE projects SET visible = ? WHERE repoName = ?')
    .run(visible ? 1 : 0, repoName);
}

/** Shows or hides a project for its owner. False when they may not share it. */
export function changeVisibility(repoName: string, visible: boolean): boolean {
  if (visible && isHiddenHere(repoName)) return false;
  setVisible(repoName, visible);
  // An owner who hides it too must not find it shared again later.
  getDb().prepare('UPDATE hidden_projects SET wasShown = 0 WHERE repoName = ?').run(repoName);
  return true;
}

/** Hides a project from everyone but its owner, who can't share it again. A second time changes nothing. */
export function hideProject(repoName: string): void {
  runInTransaction(getDb(), () => {
    getDb()
      .prepare(
        `INSERT OR IGNORE INTO hidden_projects (repoName, wasShown)
         SELECT repoName, visible FROM projects WHERE repoName = ?`,
      )
      .run(repoName);
    setVisible(repoName, false);
  });
}

/** Takes hideProject back: the project is as its owner left it, and theirs to share. */
export function unhideProject(repoName: string): void {
  runInTransaction(getDb(), () => {
    getDb()
      .prepare(
        `UPDATE projects SET visible = (SELECT wasShown FROM hidden_projects WHERE repoName = ?1)
         WHERE repoName = ?1 AND EXISTS (SELECT 1 FROM hidden_projects WHERE repoName = ?1)`,
      )
      .run(repoName);
    getDb().prepare('DELETE FROM hidden_projects WHERE repoName = ?').run(repoName);
  });
}
