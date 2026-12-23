import type { Request, Response } from 'express';
import { getGitHost } from '../lib/choose-git-host.ts';
import { answerFailure } from '../lib/answer-failure.ts';
import { readRepoNameQuery } from '../lib/repo-name-query.ts';
import { sendRead } from '../lib/send-read.ts';

/** GET /commitHistory?repoName=: the project repo's commits, newest first. */
export async function handleGetCommits(req: Request, res: Response): Promise<void> {
  const repoName = readRepoNameQuery(req, res);
  if (repoName === undefined) return;
  try {
    sendRead(res, await getGitHost().listCommits(repoName));
  } catch (error) {
    answerFailure(res, 'handleGetCommits', error, 'Failed to fetch commit history');
  }
}
