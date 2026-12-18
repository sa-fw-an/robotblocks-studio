import type { Request, Response } from 'express';
import { textField } from './request-fields.ts';

/** The `?repoName=` of a request, or undefined once it has answered 400 because there is none. */
export function readRepoNameQuery(req: Request, res: Response): string | undefined {
  const repoName = textField(req.query, 'repoName');
  if (repoName) return repoName;
  res.status(400).json({ message: 'repoName query parameter is required' });
  return undefined;
}
