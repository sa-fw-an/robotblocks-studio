import type { Request, Response } from 'express';
import { logError } from '../lib/log-error.ts';
import { parsePagination } from '../lib/pagination.ts';
import { textField } from '../lib/request-fields.ts';
import { sendRead } from '../lib/send-read.ts';
import { searchProjects } from '../services/search-projects.ts';

const MAX_QUERY_LENGTH = 100;

/** GET /search?q=&page=&limit=: one page of the published projects that match the words in `q`. */
export function handleSearchProjects(req: Request, res: Response): void {
  const query = textField(req.query, 'q');
  if (!query || query.length > MAX_QUERY_LENGTH) {
    res.status(400).json({ error: "Missing 'q' parameter for search" });
    return;
  }
  try {
    const pagination = parsePagination(textField(req.query, 'page'), textField(req.query, 'limit'));
    sendRead(res, searchProjects(query, pagination));
  } catch (error) {
    logError('handleSearchProjects', error);
    res.status(500).json({ error: 'Failed to search projects' });
  }
}
