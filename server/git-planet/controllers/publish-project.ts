import type { Request, Response } from 'express';
import { fieldOf } from '../../json.ts';
import { getDb, textOf } from '../lib/db.ts';
import { hashKey, isSameText } from '../lib/hash.ts';
import { logError } from '../lib/log-error.ts';
import { readPicture } from '../lib/picture-check.ts';
import { textField } from '../lib/request-fields.ts';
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
function publishRow(repoName: string, body: unknown, hasThumbnail: boolean): void {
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
  if (hasThumbnail) setClauses.push('hasThumbnail = 1');
  getDb()
    .prepare(`UPDATE projects SET ${setClauses.join(', ')} WHERE repoName = ?`)
    .run(...values, repoName);
}

/** POST /publish, after verifyOwner: shows a project on Planet, with a new name, description, tags or picture if sent. */
export async function handlePublishProject(req: Request, res: Response): Promise<void> {
  const repoName = textField(req.body, 'repoName');
  const key = textField(req.body, 'key');
  if (!repoName || !key) {
    res.status(400).json({ error: repoName ? 'key is required' : 'repoName is required' });
    return;
  }
  try {
    const row = getDb().prepare('SELECT hashedKey FROM projects WHERE repoName = ?').get(repoName);
    if (row === undefined) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    if (!isSameText(hashKey(key), textOf(row, 'hashedKey'))) {
      res.status(403).json({ error: 'Invalid key — permission denied' });
      return;
    }
    publishRow(repoName, req.body, await writeThumbnail(repoName, fieldOf(req.body, 'thumbnail')));
    res.status(200).json({ message: 'Project published successfully' });
  } catch (error) {
    logError('handlePublishProject', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}
