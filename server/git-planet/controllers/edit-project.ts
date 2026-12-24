import type { Request, Response } from 'express';
import { getDb } from '../lib/db.ts';
import { answerFailure } from '../lib/answer-failure.ts';
import { textField } from '../lib/request-fields.ts';
import { saveOnce } from '../services/save-once.ts';
import { updateProjectDataFile } from '../services/update-repo.ts';

/** PUT /edit, for the owner: commits a new `projectData` with `commitMessage`, and answers the new version's sha. */
export async function handleEditProject(
  req: Request,
  res: Response,
  repoName: string,
): Promise<void> {
  const commitMessage = textField(req.body, 'commitMessage');
  const projectData = textField(req.body, 'projectData');
  if (!commitMessage || !projectData) {
    res.status(400).json({ message: 'commitMessage and projectData are required' });
    return;
  }
  try {
    const sendId = textField(req.body, 'sendId');
    const sendKey = sendId === undefined ? undefined : `edit:${repoName}:${sendId}`;
    const sha = await saveOnce(sendKey, () =>
      updateProjectDataFile(repoName, projectData, commitMessage),
    );
    getDb()
      .prepare('UPDATE projects SET updatedAt = ? WHERE repoName = ?')
      .run(new Date().toISOString(), repoName);
    res.status(200).json({ message: 'Project updated successfully', sha });
  } catch (error) {
    answerFailure(res, 'handleEditProject', error, 'Failed to update project');
  }
}
