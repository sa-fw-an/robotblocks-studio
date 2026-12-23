import type { Request, Response } from 'express';
import { logError } from '../lib/log-error.ts';
import { parsePagination } from '../lib/pagination.ts';
import { textField } from '../lib/request-fields.ts';
import { sendRead } from '../lib/send-read.ts';
import { getAllRepositories } from '../services/get-all-repos.ts';

/** GET /allRepos?page=&limit=&sort=&topic=: one page of the published projects. */
export function handleGetProjects(req: Request, res: Response): void {
  try {
    const pagination = parsePagination(textField(req.query, 'page'), textField(req.query, 'limit'));
    const sort = textField(req.query, 'sort') || 'createdAt';
    sendRead(res, getAllRepositories(pagination, sort, textField(req.query, 'topic')));
  } catch (error) {
    logError('handleGetProjects', error);
    res.status(500).json({ error: 'Failed to fetch repositories' });
  }
}
