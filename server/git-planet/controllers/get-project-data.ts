import type { Request, Response } from 'express';
import { answerFailure } from '../lib/answer-failure.ts';
import { statusOf } from '../lib/http-error.ts';
import { readRepoNameQuery } from '../lib/repo-name-query.ts';
import { sendRead } from '../lib/send-read.ts';
import { getProjectData } from '../services/get-project-data.ts';

/** GET /getProjectData?repoName=: the project's newest save as `content`, ready for the app to decode. */
export async function handleGetProjectData(req: Request, res: Response): Promise<void> {
  const repoName = readRepoNameQuery(req, res);
  if (repoName === undefined) return;
  try {
    sendRead(res, { content: await getProjectData(repoName) });
  } catch (error) {
    // A link may lead to a project that was deleted.
    if (statusOf(error) === 404) res.status(404).json({ error: 'Project not found' });
    else answerFailure(res, 'handleGetProjectData', error, 'Failed to fetch project data');
  }
}
