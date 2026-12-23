import type { Request, Response } from 'express';
import { logError } from '../lib/log-error.ts';
import { textField } from '../lib/request-fields.ts';
import { sendRead } from '../lib/send-read.ts';
import { getProjectDataAtCommit } from '../services/get-project-data-at-commit.ts';

/** GET /getProjectDataAtCommit?repoName=&sha=: the project's projectData.json as it was at that commit. */
export async function handleGetProjectDataWithCommit(req: Request, res: Response): Promise<void> {
  const repoName = textField(req.query, 'repoName');
  const sha = textField(req.query, 'sha');
  if (repoName === undefined || sha === undefined) {
    res.status(400).json({ message: 'Pass a valid reponame' });
    return;
  }
  try {
    const result = await getProjectDataAtCommit(repoName, sha);
    sendRead(res, result.projectData);
  } catch (error) {
    logError('handleGetProjectDataWithCommit', error);
    res.status(500).json({ message: 'Internal error' });
  }
}
