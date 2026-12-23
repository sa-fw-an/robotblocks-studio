import type { Request, Response } from 'express';
import { fieldOf } from '../../json.ts';
import { answerFailure } from '../lib/answer-failure.ts';
import { getGitHost } from '../lib/choose-git-host.ts';
import { statusOf } from '../lib/http-error.ts';

/** POST /closePR, after verifyOwner: turns down offer `number` on the owner's project, and frees its space. */
export async function handleCloseOffer(req: Request, res: Response): Promise<void> {
  // Only the name verifyOwner checked, never one read from the request again.
  const repoName: unknown = res.locals.repoName;
  const number = fieldOf(req.body, 'number');
  if (typeof repoName !== 'string' || typeof number !== 'number') {
    res.status(400).json({ error: 'number is required' });
    return;
  }
  try {
    await getGitHost().closePull(repoName, number);
    res.json({ success: true });
  } catch (error) {
    if (statusOf(error) === 404) res.status(404).json({ error: 'No such open offer' });
    else answerFailure(res, 'handleCloseOffer', error, 'Failed to close the offer');
  }
}
