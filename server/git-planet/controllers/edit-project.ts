import type { Request, Response } from 'express';
import { getDb } from '../lib/db.ts';
import { answerFailure } from '../lib/answer-failure.ts';
import { textField } from '../lib/request-fields.ts';
import { updateProjectDataFile } from '../services/update-repo.ts';

/** PUT /edit, after verifyOwner: commits a new `projectData` with `commitMessage` to the repo whose owner was checked. */
export async function handleEditProject(req: Request, res: Response): Promise<void> {
  const commitMessage = textField(req.body, 'commitMessage');
  const projectData = textField(req.body, 'projectData');
  // Only the name verifyOwner checked, never one read from the request again.
  const repoName: unknown = res.locals.repoName;
  if (!commitMessage || !projectData) {
    res.status(400).json({ message: 'commitMessage and projectData are required' });
    return;
  }
  if (typeof repoName !== 'string' || repoName === '') {
    res.status(403).json({ message: 'Project ownership not verified' });
    return;
  }
  try {
    await updateProjectDataFile(repoName, projectData, commitMessage);
    getDb()
      .prepare('UPDATE projects SET updatedAt = ? WHERE repoName = ?')
      .run(new Date().toISOString(), repoName);
    res.status(200).json({ message: 'Project updated successfully' });
  } catch (error) {
    answerFailure(res, 'handleEditProject', error, 'Failed to update project');
  }
}
