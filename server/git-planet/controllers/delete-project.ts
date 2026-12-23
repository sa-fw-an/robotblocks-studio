import type { Request, Response } from 'express';
import { answerFailure } from '../lib/answer-failure.ts';
import { removeProject } from '../services/moderate.ts';

/** POST /delete, for the owner: deletes a project for good, with every version. Copies others made stay. */
export async function handleDeleteProject(
  _req: Request,
  res: Response,
  repoName: string,
): Promise<void> {
  try {
    await removeProject(repoName);
    res.json({ success: true });
  } catch (error) {
    answerFailure(res, 'handleDeleteProject', error, 'Failed to delete the project');
  }
}
