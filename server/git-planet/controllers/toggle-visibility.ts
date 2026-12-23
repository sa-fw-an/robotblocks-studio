import type { Request, Response } from 'express';
import { fieldOf } from '../../json.ts';
import { getDb } from '../lib/db.ts';

/** PUT /toggleVisibility, for the owner: shows (`visible: true`) or hides a project. */
export function handleToggleVisibility(req: Request, res: Response, repoName: string): void {
  const visible = fieldOf(req.body, 'visible');
  if (typeof visible !== 'boolean') {
    res.status(400).json({ error: 'visible must be a boolean' });
    return;
  }
  getDb()
    .prepare('UPDATE projects SET visible = ? WHERE repoName = ?')
    .run(visible ? 1 : 0, repoName);
  res.status(200).json({ success: true, visible });
}
