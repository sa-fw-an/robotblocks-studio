import type { Request, Response } from 'express';
import { answerFailure } from '../lib/answer-failure.ts';
import { textField } from '../lib/request-fields.ts';
import { createBranch } from '../services/create-branch.ts';

// A slash would make a folder for each part of the name.
const BRANCH_NAME = /^[A-Za-z0-9._-]+$/;

/** POST /createBranch, after verifyOwner: makes `branchName` in `repoName`, from `branchedFrom` (default `main`). */
export async function handleCreateBranch(req: Request, res: Response): Promise<void> {
  const repoName = textField(req.body, 'repoName');
  const branchName = textField(req.body, 'branchName');
  const branchedFrom = textField(req.body, 'branchedFrom') ?? 'main';
  if (!repoName || !branchName) {
    res.status(400).json({ error: 'Missing required fields: repoName, branchName' });
    return;
  }
  if (!BRANCH_NAME.test(branchName)) {
    res.status(400).json({ error: 'A branch name has only letters, digits, dots and dashes' });
    return;
  }
  try {
    const branch = await createBranch(repoName, branchName, branchedFrom);
    res.json({ success: true, branch });
  } catch (error) {
    answerFailure(res, 'handleCreateBranch', error, 'Could not create branch');
  }
}
