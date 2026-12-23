import type { Request, Response } from 'express';
import { answerFailure } from '../lib/answer-failure.ts';
import { textField } from '../lib/request-fields.ts';
import { sendRead } from '../lib/send-read.ts';
import { makeTurns } from '../lib/turns.ts';
import { forkWithHistory } from '../services/fork-with-history.ts';
import { forkNamesOf, insertForkRow } from './fork-project.ts';

// Each copies a whole repo through the server's small working space, so only two run at once and none wait.
const takeTurn = makeTurns(2, 0);

/** POST /forkHistory: like /fork, but the new repo keeps every commit of `sourceRepo`. Slower. */
export async function handleForkWithHistory(req: Request, res: Response): Promise<void> {
  const sourceRepo = textField(req.body, 'sourceRepo');
  const creatorName = textField(req.body, 'creatorName') ?? '';
  if (!sourceRepo) {
    res.status(400).json({ error: 'Missing required parameters.' });
    return;
  }
  try {
    const { projectName, theme } = forkNamesOf(sourceRepo);
    const fork = await takeTurn(() => forkWithHistory(sourceRepo, { creatorName, projectName }));
    const description = fork.description || `Fork with history of ${sourceRepo}`;
    insertForkRow({ ...fork, projectName, description, theme, creatorName });
    const { repoName, key, projectData } = fork;
    sendRead(res, { success: true, repoName, key, projectData, description: fork.description });
  } catch (error) {
    answerFailure(res, 'handleForkWithHistory', error, 'Failed to fork with history.');
  }
}
