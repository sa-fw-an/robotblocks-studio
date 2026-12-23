import type { RequestHandler, Response } from 'express';
import { countUnsentAnswers } from '../../unsent-answers.ts';

// Saves, zips and offers can be 10 MB each, and a fast reader takes one in a moment. One caller's share is a small part,
// so a few slow readers can't keep everyone else out.
const unsent = countUnsentAnswers({ perCaller: 10_000_000, total: 120_000_000 });

/** Answers 503: too much is going on at once, so try again in a moment. */
export function sayBusy(res: Response): void {
  res.type('json').status(503).send({ error: 'busy' });
}

/** Whether this caller, or everyone together, has so much still unread that no more big answers are made for now. */
export function isUnreadFull(res: Response): boolean {
  return unsent.isFullFor(res);
}

/** Stands before a read, and refuses it before any work while too much is unread. */
export const refuseWhileUnread: RequestHandler = (_req, res, next) => {
  if (isUnreadFull(res)) sayBusy(res);
  else next();
};

/** Sends an answer, bytes or a value as JSON, and counts it until its caller has read it. The work is done by now,
 * like a copy with its only key, so this never refuses: ask `isUnreadFull` before the work. */
export function sendRead(res: Response, answer: unknown): void {
  const bytes = Buffer.isBuffer(answer) ? answer : Buffer.from(JSON.stringify(answer));
  unsent.hold(res, bytes.length);
  if (!Buffer.isBuffer(answer)) res.type('json');
  res.status(200).send(bytes);
}
