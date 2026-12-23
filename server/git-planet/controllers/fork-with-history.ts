import type { Request, Response } from 'express';
import { answerFailure } from '../lib/answer-failure.ts';
import { statusOf } from '../lib/http-error.ts';
import { textField } from '../lib/request-fields.ts';
import { sendRead } from '../lib/send-read.ts';
import { makeTurns } from '../lib/turns.ts';
import { forkWithHistory } from '../services/fork-with-history.ts';
import type { SignedIn } from '../services/sessions.ts';
import { forkNamesOf, keepFork } from './fork-project.ts';

// Each copies a whole repo through the server's small working space, so only two run at once and none wait.
const takeTurn = makeTurns(2, 0);

/** POST /forkHistory: like /fork, but the new repo keeps every commit of `sourceRepo`. Slower. */
export async function handleForkWithHistory(
  req: Request,
  res: Response,
  account: SignedIn,
): Promise<void> {
  const sourceRepo = textField(req.body, 'sourceRepo');
  if (!sourceRepo) {
    res.status(400).json({ error: 'Missing required parameters.' });
    return;
  }
  try {
    const { projectName, theme, original } = forkNamesOf(sourceRepo);
    const fork = await takeTurn(() => forkWithHistory(sourceRepo, projectName));
    const words = original ?? fork.description;
    const description = words || `Fork with history of ${sourceRepo}`;
    await keepFork({ ...fork, projectName, description, theme, remixedFrom: sourceRepo, account });
    const { repoName, projectData } = fork;
    sendRead(res, { success: true, repoName, projectData, description: words });
  } catch (error) {
    if (statusOf(error) === 404) res.status(404).json({ error: 'Project not found' });
    else answerFailure(res, 'handleForkWithHistory', error, 'Failed to fork with history.');
  }
}
