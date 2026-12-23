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
// The app always sends a save as one text. A save of loose parts would be opened again on every read.
const SAVES = ['projectData', 'updatedProjectData'];
const MOST_TAGS = 10;
const MOST_TAG_CHARS = 50;

function areTagsFine(tags: unknown): boolean {
  if (tags === undefined) return true;
  if (!Array.isArray(tags) || tags.length > MOST_TAGS) return false;
  return tags.every((tag) => typeof tag === 'string' && tag.length <= MOST_TAG_CHARS);
}

// What is wrong with the body, or undefined when it is fine.
function problemIn(body: unknown): string | undefined {
  const tooLong = Object.entries(MOST_CHARS).find(([name, most]) => {
    const value = fieldOf(body, name);
    return typeof value === 'string' && value.length > most;
  });
  if (tooLong !== undefined) return `${tooLong[0]} is too long`;
  if (!areTagsFine(fieldOf(body, 'tags'))) return 'tags is too long';
  const notText = SAVES.find(
    (name) => !['string', 'undefined'].includes(typeof fieldOf(body, name)),
  );
  return notText === undefined ? undefined : `${notText} must be a text`;
}

/** Answers 400 when a text in the body is longer than anyone would type, there are too many tags, or a save is not one text. */
export function checkFields(req: Request, res: Response, next: NextFunction): void {
  const problem = problemIn(req.body);
  if (problem === undefined) next();
  else res.status(400).json({ error: problem });
}
