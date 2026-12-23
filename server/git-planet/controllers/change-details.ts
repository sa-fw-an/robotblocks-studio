import type { Request, Response } from 'express';
import { fieldOf } from '../../json.ts';
import { getDb } from '../lib/db.ts';
import { textField } from '../lib/request-fields.ts';

/** PUT /details, for the owner: a project's new name, description and tags. A blank description or no tags clears them. */
export function handleChangeDetails(req: Request, res: Response, repoName: string): void {
  const projectName = textField(req.body, 'projectName')?.trim();
  const description = textField(req.body, 'description')?.trim();
  const tags = fieldOf(req.body, 'tags');
  if (!projectName || description === undefined || !Array.isArray(tags)) {
    res.status(400).json({ error: 'projectName, description and tags are required' });
    return;
  }
  // The date stays: new words must not put an old project first in Newest.
  getDb()
    .prepare('UPDATE projects SET projectName = ?, description = ?, theme = ? WHERE repoName = ?')
    .run(projectName, description, tags.join(','), repoName);
  res.json({ success: true });
}
