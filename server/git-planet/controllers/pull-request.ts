import type { Request, Response } from 'express';
import { callerGroup } from '../../caller-group.ts';
import { answerFailure } from '../lib/answer-failure.ts';
import { statusOf } from '../lib/http-error.ts';
import { textField } from '../lib/request-fields.ts';
import { signedInAccount } from '../middleware/signed-in.ts';
import { createPRFromFork } from '../services/pull-request-service.ts';

/** POST /create-pr, for the fork's owner: asks the project `forkRepo` came from to take `updatedProjectData`, as a pull request. */
export async function handleCreatePR(req: Request, res: Response, forkRepo: string): Promise<void> {
  const updatedProjectData = textField(req.body, 'updatedProjectData');
  if (!updatedProjectData) {
    res.status(400).json({ error: 'forkRepo and updatedProjectData are required.' });
    return;
  }
  const caller = callerGroup(req.ip ?? '');
  // With an owner key nobody is signed in, and only the caller counts.
  const username = signedInAccount(req)?.username ?? caller;
  try {
    const pr = await createPRFromFork({ forkRepo, updatedProjectData, username, caller });
    res.json({ success: true, prUrl: pr.html_url });
  } catch (error) {
    // The project it was made from was deleted.
    if (statusOf(error) === 404) res.status(404).json({ error: 'Project not found' });
    else answerFailure(res, 'handleCreatePR', error, 'Failed to create PR');
  }
}
