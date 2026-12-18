import type { Request, Response } from 'express';
import { fieldOf } from '../../json.ts';
import { logError } from '../lib/log-error.ts';
import { textField } from '../lib/request-fields.ts';
import { createPRFromFork } from '../services/pull-request-service.ts';

/** POST /create-pr: asks the project `forkRepo` came from to take `updatedProjectData`, as a pull request. */
export async function handleCreatePR(req: Request, res: Response): Promise<void> {
  const forkRepo = textField(req.body, 'forkRepo');
  const updatedProjectData = fieldOf(req.body, 'updatedProjectData');
  if (!forkRepo || updatedProjectData === undefined || updatedProjectData === null) {
    res.status(400).json({ error: 'forkRepo and updatedProjectData are required.' });
    return;
  }
  try {
    const pr = await createPRFromFork({ forkRepo, updatedProjectData });
    res.json({ success: true, prUrl: pr.html_url });
  } catch (error) {
    logError('handleCreatePR', error);
    res.status(500).json({ error: 'Failed to create PR' });
  }
}
