import { getGitHost, gitHostMode } from '../lib/choose-git-host.ts';
import { getDb } from '../lib/db.ts';
import type { Row } from '../lib/db.ts';
import { httpError } from '../lib/http-error.ts';
import { existingRepoFolder, isSafeName } from '../lib/local-github-paths.ts';
import { clearIssues, listIssues } from '../lib/local-github-records.ts';
import type { Issue } from '../lib/local-github-records.ts';
import { keepNameTaken } from './project-names.ts';
import { forgetSaves } from './save-once.ts';

const DEFAULT_MODERATION_REPO = 'planet-moderation';
const MOST_LISTED = 100;

/** The repo whose issues are the reports: MODERATION_REPO, or `planet-moderation`. */
export function moderationRepo(): string {
  return process.env.MODERATION_REPO || DEFAULT_MODERATION_REPO;
}

/** Every report kept on this computer, oldest first. */
export function listReports(): Issue[] {
  return listIssues(moderationRepo());
}

/** Forgets every report, once they are dealt with. */
export function clearReports(): void {
  clearIssues(moderationRepo());
}

/** The newest projects, hidden ones too, with the words others see. */
export function listNewest(): Row[] {
  return getDb()
    .prepare(
      `SELECT repoName, projectName, description, creatorName, visible, createdAt
       FROM projects ORDER BY createdAt DESC LIMIT ?`,
    )
    .all(MOST_LISTED);
}

/** Deletes a project for good: its repo with every version, and its place in the lists. Copies others made stay. */
export async function removeProject(repoName: string): Promise<void> {
  keepNameTaken(repoName);
  // An older project may have a name no repo can have: then only its place in the lists goes.
  if (isSafeName(repoName)) await getGitHost().deleteRepo(repoName);
  getDb().prepare('DELETE FROM projects WHERE repoName = ?').run(repoName);
  forgetSaves(repoName);
}

/** Like removeProject, for a name typed by hand: fails when there is no such project. */
export async function deleteProject(repoName: string): Promise<void> {
  const row = getDb().prepare('SELECT 1 FROM projects WHERE repoName = ?').get(repoName);
  if (row === undefined) {
    // On GitHub, a repo outside Planet's lists may be anything: it is not Planet's to delete.
    if (gitHostMode() === 'real') throw httpError(404, 'Not Found');
    existingRepoFolder(repoName);
  }
  await removeProject(repoName);
}
