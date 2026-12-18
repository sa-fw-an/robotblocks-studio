import type { Request, Response } from 'express';
import { fieldOf } from '../../json.ts';
import { logError } from '../lib/log-error.ts';
import { textField } from '../lib/request-fields.ts';
import { getLikeCount, likeProject } from '../services/like-project.ts';

/** POST /like: `userId` likes (`like: true`) or unlikes a published project. Each person counts once. */
export function handleLikeProject(req: Request, res: Response): void {
  const repoName = textField(req.body, 'repoName')?.trim();
  const userId = textField(req.body, 'userId')?.trim();
  const like = fieldOf(req.body, 'like');
  if (!repoName || !userId || typeof like !== 'boolean') {
    res.status(400).json({ error: 'repoName, userId, and boolean like are required' });
    return;
  }
  try {
    const result = likeProject({ repoName, userId, like });
    if (result === null) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.status(200).json(result);
  } catch (error) {
    logError('handleLikeProject', error);
    res.status(500).json({ error: 'Failed to update like' });
  }
}

/** GET /likes/:repoName: how many people like a published project. */
export function handleGetLikeCount(req: Request, res: Response): void {
  const repoName = textField(req.params, 'repoName') ?? '';
  try {
    const result = getLikeCount(repoName);
    if (result === null) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.status(200).json({ repoName, likes: result.likes });
  } catch (error) {
    logError('handleGetLikeCount', error);
    res.status(500).json({ error: 'Failed to fetch likes' });
  }
}
