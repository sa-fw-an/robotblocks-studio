import type { Request, Response } from 'express';
import { logError } from '../lib/log-error.ts';
import { textField } from '../lib/request-fields.ts';
import { sendRead } from '../lib/send-read.ts';
import { getOpenPullRequestsWithProjectData } from '../services/get-pull-req.ts';

// A browser can't send a body with GET, so the repo comes in the query.
/** GET /openPR?repo=: the repo's open pull requests, each with the save on its branch. */
export async function handleGetOpenPullRequests(req: Request, res: Response): Promise<void> {
  const repo = textField(req.query, 'repo');
  if (!repo) {
    res.status(400).json({ error: "Missing or invalid 'repo' query parameter." });
    return;
  }
  try {
    sendRead(res, await getOpenPullRequestsWithProjectData(repo));
  } catch (error) {
    logError('handleGetOpenPullRequests', error);
    res.status(500).json({ error: 'Failed to fetch pull requests.' });
  }
}
