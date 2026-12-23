import type { NextFunction, Request, Response } from 'express';
import { fieldOf } from '../../json.ts';

// A folder's name can't be longer, and a repo is a folder.
const MOST_NAME_CHARS = 200;
// Each a little more than the app's own boxes take. The save has no line here: the body's size limits it.
const MOST_CHARS: Readonly<Record<string, number>> = {
  repoName: MOST_NAME_CHARS,
  repositoryName: MOST_NAME_CHARS,
  sourceRepo: MOST_NAME_CHARS,
  forkRepo: MOST_NAME_CHARS,
  key: 100,
  projectName: 100,
  description: 1_000,
  theme: 300,
  creatorName: 100,
  commitMessage: 200,
  branchName: 100,
  branchedFrom: 100,
  userId: 100,
};
const MOST_TAGS = 10;
const MOST_TAG_CHARS = 50;

function areTagsFine(tags: unknown): boolean {
  if (tags === undefined) return true;
  if (!Array.isArray(tags) || tags.length > MOST_TAGS) return false;
  return tags.every((tag) => typeof tag === 'string' && tag.length <= MOST_TAG_CHARS);
}

/** Answers 400 when a text in the body is longer than anyone would type, or there are too many tags. */
export function checkFields(req: Request, res: Response, next: NextFunction): void {
  const body: unknown = req.body;
  const tooLong = Object.entries(MOST_CHARS).find(([name, most]) => {
    const value = fieldOf(body, name);
    return typeof value === 'string' && value.length > most;
  });
  if (tooLong !== undefined || !areTagsFine(fieldOf(body, 'tags'))) {
    res.status(400).json({ error: `${tooLong?.[0] ?? 'tags'} is too long` });
    return;
  }
  next();
}
