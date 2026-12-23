import type { Request, Response } from 'express';
import { callerGroup } from '../../caller-group.ts';
import { answerFailure } from '../lib/answer-failure.ts';
import { textField } from '../lib/request-fields.ts';
import { createPRFromFork } from '../services/pull-request-service.ts';

/** POST /create-pr, after verifyOwner: asks the project `forkRepo` came from to take `updatedProjectData`, as a pull request. */
export async function handleCreatePR(req: Request, res: Response): Promise<void> {
  // Only the name verifyOwner checked, never one read from the request again.
  const forkRepo: unknown = res.locals.repoName;
  const updatedProjectData = textField(req.body, 'updatedProjectData');
  if (typeof forkRepo !== 'string' || !updatedProjectData) {
    res.status(400).json({ error: 'forkRepo and updatedProjectData are required.' });
    return;
  }
  const caller = callerGroup(req.ip ?? '');
  try {
    const pr = await createPRFromFork({ forkRepo, updatedProjectData, caller });
    res.json({ success: true, prUrl: pr.html_url });
  } catch (error) {
    answerFailure(res, 'handleCreatePR', error, 'Failed to create PR');
  }
}
