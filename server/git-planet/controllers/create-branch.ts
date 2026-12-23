import type { Request, Response } from 'express';
import { logError } from '../lib/log-error.ts';
import { textField } from '../lib/request-fields.ts';
import { createBranch } from '../services/create-branch.ts';

/** POST /createBranch, after verifyOwner: makes `branchName` in `repoName`, from `branchedFrom` (default `main`). */
export async function handleCreateBranch(req: Request, res: Response): Promise<void> {
  const repoName = textField(req.body, 'repoName');
  const branchName = textField(req.body, 'branchName');
  const branchedFrom = textField(req.body, 'branchedFrom') ?? 'main';
  if (!repoName || !branchName) {
    res.status(400).json({ error: 'Missing required fields: repoName, branchName' });
    return;
  }
  try {
    const branch = await createBranch(repoName, branchName, branchedFrom);
    res.json({ success: true, branch });
  } catch (error) {
    logError('handleCreateBranch', error);
    res.status(500).json({ error: 'Could not create branch' });
  }
}
