import type { Request, Response } from 'express';
import { getDb, textOf } from '../lib/db.ts';
import { hashKey } from '../lib/hash.ts';
import { answerFailure } from '../lib/answer-failure.ts';
import { textField } from '../lib/request-fields.ts';
import { sendRead } from '../lib/send-read.ts';
import { UNNAMED_FORK, forkRepo } from '../services/fork-repo.ts';

/** A fork's row: hidden (visible = 0) until its owner publishes it. */
export type ForkRow = {
  repoName: string;
  projectName: string;
  description: string;
  theme: string;
  creatorName: string;
  key: string;
};

/** The name and tags a fork of `sourceRepo` gets from the project it copies. */
export function forkNamesOf(sourceRepo: string) {
  const original = getDb()
    .prepare('SELECT theme, projectName FROM projects WHERE repoName = ?')
    .get(sourceRepo);
  const originalName = original === undefined ? '' : textOf(original, 'projectName');
  const theme = original === undefined ? '' : textOf(original, 'theme');
  return { projectName: `${UNNAMED_FORK}${originalName || sourceRepo}`, theme: theme || 'default' };
}

/** Keeps a new fork's row, unless one by that name is there already. */
export function insertForkRow(fork: ForkRow): void {
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT OR IGNORE INTO projects
        (repoName, projectName, description, theme, creatorName, createdAt, updatedAt,
         likes, downloads, hasThumbnail, visible, hashedKey)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, ?)`,
    )
    .run(
      fork.repoName,
      fork.projectName,
      fork.description,
      fork.theme,
      fork.creatorName,
      now,
      now,
      hashKey(fork.key),
    );
}

/** POST /fork: copies project `repositoryName` into a new repo with a new owner key. */
export async function handleForkProject(req: Request, res: Response): Promise<void> {
  const repositoryName = textField(req.body, 'repositoryName');
  const creatorName = textField(req.body, 'creatorName') ?? '';
  if (!repositoryName) {
    res.status(400).json({ error: 'repositoryName is required' });
    return;
  }
  try {
    const { projectName, theme } = forkNamesOf(repositoryName);
    const fork = await forkRepo(repositoryName, { creatorName, projectName });
    const description = fork.description || `Fork of ${repositoryName}`;
    insertForkRow({ ...fork, projectName, description, theme, creatorName });
    sendRead(res, {
      repoName: fork.repoName,
      key: fork.key,
      projectData: fork.projectData,
      description: fork.description,
    });
  } catch (error) {
    answerFailure(res, 'handleForkProject', error, 'Could not fork repository');
  }
}
