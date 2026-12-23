import type { Request, Response } from 'express';
import { logError } from '../lib/log-error.ts';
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
    logError('handleGetProjectData', error);
    res.status(500).json({ error: 'Failed to fetch project data' });
  }
}
