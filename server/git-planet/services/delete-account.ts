import { gitHostMode } from '../lib/choose-git-host.ts';
import { getDb, numberOf, textOf } from '../lib/db.ts';
import type { Row } from '../lib/db.ts';
import { removeProject } from './moderate.ts';

const MOST_LISTED = 100;

/** The newest accounts, each with how many projects it has. */
export function listAccounts(): Row[] {
  return getDb()
    .prepare(
      `SELECT username, createdAt,
         (SELECT count(*) FROM project_owners WHERE accountId = accounts.id) AS projects
       FROM accounts ORDER BY id DESC LIMIT ?`,
    )
    .all(MOST_LISTED);
}

/** The id of the account with this name, or undefined. */
export function findAccountId(username: string): number | undefined {
  const row = getDb().prepare('SELECT id FROM accounts WHERE username = ?').get(username);
  return row === undefined ? undefined : numberOf(row, 'id');
}

// On the real GitHub the repos stay there, and only leave Planet's lists.
async function deleteProjectsOf(accountId: number): Promise<void> {
  const rows = getDb()
    .prepare('SELECT repoName FROM project_owners WHERE accountId = ?')
    .all(accountId);
  for (const row of rows) {
    const repoName = textOf(row, 'repoName');
    if (gitHostMode() === 'local') await removeProject(repoName);
    else getDb().prepare('DELETE FROM projects WHERE repoName = ?').run(repoName);
  }
}

/** Deletes an account for good, with all its projects. The projects go first, so one that fails can be tried again. */
export async function deleteAccount(accountId: number): Promise<void> {
  await deleteProjectsOf(accountId);
  // Its sessions go with it.
  getDb().prepare('DELETE FROM accounts WHERE id = ?').run(accountId);
}
