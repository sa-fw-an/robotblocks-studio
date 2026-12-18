import type { Request, Response } from 'express';
import { logError } from '../lib/log-error.ts';
import { textField } from '../lib/request-fields.ts';
import { getProjectDetails } from '../services/get-project-details.ts';

/** GET /project/:repoName: one published project's public columns. */
export function handleGetProjectDetails(req: Request, res: Response): void {
  try {
    const project = getProjectDetails(textField(req.params, 'repoName') ?? '');
    if (project === null) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.status(200).json(project);
  } catch (error) {
    logError('handleGetProjectDetails', error);
    res.status(500).json({ error: 'Failed to fetch project details' });
  }
}
