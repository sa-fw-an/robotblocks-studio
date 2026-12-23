import type { Request, Response } from 'express';
import { fieldOf } from '../../json.ts';
import { getDb } from '../lib/db.ts';

/** PUT /toggleVisibility, after verifyOwner: shows (`visible: true`) or hides a project. */
export function handleToggleVisibility(req: Request, res: Response): void {
  // Only the name verifyOwner checked, never one read from the request again.
  const repoName: unknown = res.locals.repoName;
  const visible = fieldOf(req.body, 'visible');
  if (typeof repoName !== 'string' || typeof visible !== 'boolean') {
    res.status(400).json({ error: 'visible must be a boolean' });
    return;
  }
  getDb()
    .prepare('UPDATE projects SET visible = ? WHERE repoName = ?')
    .run(visible ? 1 : 0, repoName);
  res.status(200).json({ success: true, visible });
}
