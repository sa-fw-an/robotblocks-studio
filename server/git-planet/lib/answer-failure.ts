import type { Response } from 'express';
import { statusOf } from './http-error.ts';
import { logError } from './log-error.ts';

// The project is full, too much is asked at once, the server is busy, or Planet is full: the app has clear words for these.
const CLEAR_STATUSES = [413, 429, 503, 507];

/** Answers that whoever runs the server hid this project, so its owner can't share it. */
export function refuseHiddenHere(res: Response): void {
  res.status(403).json({ error: 'hidden-by-moderator' });
}

/** Answers a change that failed: a limit by its own status and word, anything else as 500 with `words`. */
export function answerFailure(res: Response, where: string, error: unknown, words: string): void {
  const status = statusOf(error);
  if (status !== undefined && CLEAR_STATUSES.includes(status) && error instanceof Error) {
    res.status(status).json({ error: error.message });
    return;
  }
  logError(where, error);
  res.status(500).json({ error: words });
}
