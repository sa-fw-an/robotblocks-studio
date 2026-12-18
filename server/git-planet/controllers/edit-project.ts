import type { Request, Response } from 'express';
import { fieldOf } from '../../json.ts';
import { getDb } from '../lib/db.ts';
import { logError } from '../lib/log-error.ts';
import { textField } from '../lib/request-fields.ts';
import { updateProjectDataFile } from '../services/update-repo.ts';

/** PUT /edit, after verifyOwner: commits a new `projectData` with `commitMessage` to the repo whose key was checked. */
export async function handleEditProject(req: Request, res: Response): Promise<void> {
  const commitMessage = textField(req.body, 'commitMessage');
  // Only the name verifyOwner checked, never one read from the request again.
  const repoName: unknown = res.locals.repoName;
  if (!commitMessage) {
    res.status(400).json({ message: 'commitMessage is required' });
    return;
  }
  if (typeof repoName !== 'string' || repoName === '') {
    res.status(403).json({ message: 'Project ownership not verified' });
    return;
  }
  try {
    await updateProjectDataFile(repoName, fieldOf(req.body, 'projectData'), commitMessage);
    getDb()
      .prepare('UPDATE projects SET updatedAt = ? WHERE repoName = ?')
      .run(new Date().toISOString(), repoName);
    res.status(200).json({ message: 'Project updated successfully' });
  } catch (error) {
    logError('handleEditProject', error);
    res.status(500).json({ error: 'Failed to update project' });
  }
}
