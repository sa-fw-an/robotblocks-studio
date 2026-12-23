import type { RequestHandler, Response } from 'express';
import { countUnsentAnswers } from '../../unsent-answers.ts';

// Saves, zips and offers can be 10 MB each. A fast reader takes one in a moment, so these fit a whole class.
const unsent = countUnsentAnswers({ perCaller: 50_000_000, total: 100_000_000 });

function sayBusy(res: Response): void {
  // A picture's answer may already say to keep it for an hour.
  res.setHeader('Cache-Control', 'no-store');
  res.type('json').status(503).send({ error: 'busy' });
}

/** Stands before a read of a whole save, version, offer or zip: refuses it before any work, while too much is unread. */
export const refuseWhileUnread: RequestHandler = (_req, res, next) => {
  if (unsent.isFullFor(res)) sayBusy(res);
  else next();
};

/** Sends what a caller asked to read, bytes or a value as JSON, or 503 while too many big answers are still unread. */
export function sendRead(res: Response, answer: unknown): void {
  if (unsent.isFullFor(res)) {
    sayBusy(res);
    return;
  }
  const bytes = Buffer.isBuffer(answer) ? answer : Buffer.from(JSON.stringify(answer));
  unsent.hold(res, bytes.length);
  if (!Buffer.isBuffer(answer)) res.type('json');
  res.status(200).send(bytes);
}
