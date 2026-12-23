import type { Request, Response } from 'express';
import { getGitHost } from '../lib/choose-git-host.ts';
import { logError } from '../lib/log-error.ts';
import { readRepoNameQuery } from '../lib/repo-name-query.ts';
import { sendRead } from '../lib/send-read.ts';

/** GET /commitHistory?repoName=: the project repo's commits, newest first. */
export async function handleGetCommits(req: Request, res: Response): Promise<void> {
  const repoName = readRepoNameQuery(req, res);
  if (repoName === undefined) return;
  try {
    sendRead(res, await getGitHost().listCommits(repoName));
  } catch (error) {
    logError('handleGetCommits', error);
    res.status(500).json({ error: 'Failed to fetch commit history' });
  }
}
