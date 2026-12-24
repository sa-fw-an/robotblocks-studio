import type { Request, Response } from 'express';
import { getDb, runInTransaction, textOf } from '../lib/db.ts';
import { answerFailure } from '../lib/answer-failure.ts';
import { statusOf } from '../lib/http-error.ts';
import { textField } from '../lib/request-fields.ts';
import { sendRead } from '../lib/send-read.ts';
import { UNNAMED_FORK, forkRepo } from '../services/fork-repo.ts';
import { setOwner } from '../services/project-owners.ts';
import { orUndoRepo } from '../services/undo-new-repo.ts';
import type { SignedIn } from '../services/sessions.ts';

/** A new fork, the project it was made from, and the account it belongs to. */
export type ForkRow = {
  repoName: string;
  projectName: string;
  description: string;
  theme: string;
  remixedFrom: string;
  account: SignedIn;
};

/** The name and tags a fork of `sourceRepo` gets from the project it copies, and that project's own description. */
export function forkNamesOf(sourceRepo: string) {
  const original = getDb()
    .prepare('SELECT theme, projectName, description FROM projects WHERE repoName = ?')
    .get(sourceRepo);
  const originalName = original === undefined ? '' : textOf(original, 'projectName');
  const theme = original === undefined ? '' : textOf(original, 'theme');
  return {
    projectName: `${UNNAMED_FORK}${originalName || sourceRepo}`,
    theme: theme || 'default',
    // The repo keeps the first description; the one its owner changed is here.
    original: original === undefined ? undefined : textOf(original, 'description'),
  };
}

// Hidden (visible = 0) until its owner publishes it. It has a picture when the project it copies has one.
function insertForkRow(fork: ForkRow): void {
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT OR IGNORE INTO projects
        (repoName, projectName, description, theme, creatorName, createdAt, updatedAt,
         likes, downloads, hasThumbnail, visible)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0,
         COALESCE((SELECT hasThumbnail FROM projects WHERE repoName = ?), 0), 0)`,
    )
    .run(
      fork.repoName,
      fork.projectName,
      fork.description,
      fork.theme,
      fork.account.username,
      now,
      now,
      fork.remixedFrom,
    );
}

/** Keeps a new fork in the list of projects, and whose it is. */
export async function keepFork(fork: ForkRow): Promise<void> {
  const { repoName, remixedFrom, account } = fork;
  // This fails too when the account was deleted meanwhile.
  await orUndoRepo(repoName, () => {
    runInTransaction(getDb(), () => {
      insertForkRow(fork);
      setOwner({ repoName, accountId: account.accountId, remixedFrom });
    });
  });
}

/** POST /fork: copies project `repositoryName` into a new repo of the account's own. */
export async function handleForkProject(
  req: Request,
  res: Response,
  account: SignedIn,
): Promise<void> {
  const repositoryName = textField(req.body, 'repositoryName');
  if (!repositoryName) {
    res.status(400).json({ error: 'repositoryName is required' });
    return;
  }
  try {
    const { projectName, theme, original } = forkNamesOf(repositoryName);
    const fork = await forkRepo(repositoryName, projectName);
    const words = original ?? fork.description;
    const description = words || `Fork of ${repositoryName}`;
    await keepFork({
      ...fork,
      projectName,
      description,
      theme,
      remixedFrom: repositoryName,
      account,
    });
    sendRead(res, {
      repoName: fork.repoName,
      projectData: fork.projectData,
      description: words,
    });
  } catch (error) {
    if (statusOf(error) === 404) res.status(404).json({ error: 'Project not found' });
    else answerFailure(res, 'handleForkProject', error, 'Could not fork repository');
  }
}
