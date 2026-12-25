import type { Request, Response } from 'express';
import { fieldOf } from '../../json.ts';
import { refuseHiddenHere } from '../lib/answer-failure.ts';
import { getDb } from '../lib/db.ts';
import { logError } from '../lib/log-error.ts';
import { readPicture } from '../lib/picture-check.ts';
import { textField } from '../lib/request-fields.ts';
import { isHiddenHere } from '../services/hide-project.ts';
import { updateThumbnailFile } from '../services/update-thumbnail.ts';

// The picture is the canvas at the moment of publishing; a project is still published when it can't be written.
async function writeThumbnail(repoName: string, thumbnail: unknown): Promise<boolean> {
  const picture = readPicture(thumbnail);
  if (picture === undefined) return false;
  try {
    await updateThumbnailFile(repoName, picture);
    return true;
  } catch (error) {
    logError('handlePublishProject', error);
    return false;
  }
}

// Each field the caller sent changes its column; visible and updatedAt always change.
function publishRow(repoName: string, body: unknown, hasNewPicture: boolean): void {
  const setClauses = ['visible = 1', 'updatedAt = ?'];
  const values: (string | number)[] = [new Date().toISOString()];
  const projectName = textField(body, 'projectName')?.trim();
  const description = textField(body, 'description');
  const tags = fieldOf(body, 'tags');
  if (projectName) {
    setClauses.push('projectName = ?');
    values.push(projectName);
  }
  if (description) {
    setClauses.push('description = ?');
    values.push(description.trim());
  }
  if (Array.isArray(tags) && tags.length > 0) {
    setClauses.push('theme = ?');
    values.push(tags.map(String).join(','));
  }
  if (hasNewPicture) setClauses.push('hasThumbnail = 1');
  // The file stays in the repo's history, but is not shown any more.
  if (fieldOf(body, 'thumbnail') === null) setClauses.push('hasThumbnail = 0');
  getDb()
    .prepare(`UPDATE projects SET ${setClauses.join(', ')} WHERE repoName = ?`)
    .run(...values, repoName);
}

/** POST /publish, for the owner: shows a project on Planet, with a new name, description, tags or picture if sent. */
export async function handlePublishProject(
  req: Request,
  res: Response,
  repoName: string,
): Promise<void> {
  try {
    const hasNewPicture = await writeThumbnail(repoName, fieldOf(req.body, 'thumbnail'));
    // Checked after the wait, as the project may be hidden while its picture is written.
    if (isHiddenHere(repoName)) {
      refuseHiddenHere(res);
      return;
    }
    publishRow(repoName, req.body, hasNewPicture);
    res.status(200).json({ message: 'Project published successfully' });
  } catch (error) {
    logError('handlePublishProject', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}
