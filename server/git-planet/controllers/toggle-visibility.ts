import type { Request, Response } from 'express';
import { fieldOf } from '../../json.ts';
import { refuseHiddenHere } from '../lib/answer-failure.ts';
import { changeVisibility } from '../services/hide-project.ts';

/** PUT /toggleVisibility, for the owner: shows (`visible: true`) or hides a project. */
export function handleToggleVisibility(req: Request, res: Response, repoName: string): void {
  const visible = fieldOf(req.body, 'visible');
  if (typeof visible !== 'boolean') {
    res.status(400).json({ error: 'visible must be a boolean' });
    return;
  }
  if (!changeVisibility(repoName, visible)) {
    refuseHiddenHere(res);
    return;
  }
  res.status(200).json({ success: true, visible });
}
