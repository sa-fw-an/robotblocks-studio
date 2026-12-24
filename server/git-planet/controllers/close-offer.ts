import type { Request, Response } from 'express';
import { fieldOf } from '../../json.ts';
import { answerFailure } from '../lib/answer-failure.ts';
import { getGitHost } from '../lib/choose-git-host.ts';
import { statusOf } from '../lib/http-error.ts';
import { countOffers } from '../services/count-offers.ts';

/** POST /closePR, for the owner: turns down offer `number` on their project, and frees its space. */
export async function handleCloseOffer(
  req: Request,
  res: Response,
  repoName: string,
): Promise<void> {
  const number = fieldOf(req.body, 'number');
  if (typeof number !== 'number') {
    res.status(400).json({ error: 'number is required' });
    return;
  }
  try {
    await getGitHost().closePull(repoName, number);
    await countOffers(repoName);
    res.json({ success: true });
  } catch (error) {
    if (statusOf(error) === 404) res.status(404).json({ error: 'No such open offer' });
    else answerFailure(res, 'handleCloseOffer', error, 'Failed to close the offer');
  }
}
