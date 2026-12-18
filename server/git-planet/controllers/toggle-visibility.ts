import type { Request, Response } from 'express';
import { fieldOf } from '../../json.ts';
import { logError } from '../lib/log-error.ts';
import { textField } from '../lib/request-fields.ts';
import { toggleProjectVisibility, VisibilityError } from '../services/toggle-visibility.ts';

/** PUT /toggleVisibility: the owner shows (`visible: true`) or hides their project. */
export function handleToggleVisibility(req: Request, res: Response): void {
  const repoName = textField(req.body, 'repoName')?.trim();
  const key = textField(req.body, 'key');
  const visible = fieldOf(req.body, 'visible');
  if (!repoName) {
    res.status(400).json({ error: 'repoName is required' });
    return;
  }
  if (!key) {
    res.status(400).json({ error: 'key is required' });
    return;
  }
  if (typeof visible !== 'boolean') {
    res.status(400).json({ error: 'visible must be a boolean' });
    return;
  }
  try {
    toggleProjectVisibility(repoName, key, visible);
    res.status(200).json({ success: true, visible });
  } catch (error) {
    if (error instanceof VisibilityError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    logError('handleToggleVisibility', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}
