import type { Request, RequestHandler, Response } from 'express';
import { callerGroup } from '../../caller-group.ts';
import { getGitHost } from '../lib/choose-git-host.ts';
import { textField } from '../lib/request-fields.ts';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
// What one caller may add to Planet in a day, so no one fills it alone. A class shares one address.
const MOST_BYTES_A_DAY = 100_000_000;
// A body that doesn't say its size counts as the biggest Planet takes.
const UNKNOWN_BODY_BYTES = 10_000_000;

function refuse(res: Response): void {
  res.setHeader('connection', 'close');
  res.status(429).json({ error: 'Too much sent today. Try again tomorrow.' });
}

/** Counts the bytes each caller adds in a day: `body` before a body is read, and `copy` for the project a fork copies,
 * named in the `field` its handler reads. */
export function makeDailyShare() {
  let day = 0;
  const usedBy = new Map<string, number>();
  const mayAdd = (req: Request, bytes: number): boolean => {
    const today = Math.floor(Date.now() / ONE_DAY_MS);
    if (today !== day) usedBy.clear();
    day = today;
    const caller = callerGroup(req.ip ?? '');
    const used = (usedBy.get(caller) ?? 0) + bytes;
    if (used > MOST_BYTES_A_DAY) return false;
    usedBy.set(caller, used);
    return true;
  };
  const body: RequestHandler = (req, res, next) => {
    if (mayAdd(req, Number(req.headers['content-length'] ?? UNKNOWN_BODY_BYTES))) next();
    else refuse(res);
  };
  const copy = (field: 'repositoryName' | 'sourceRepo'): RequestHandler => {
    return (req, res, next) => {
      if (mayAdd(req, getGitHost().sizeOf(textField(req.body, field) ?? ''))) next();
      else refuse(res);
    };
  };
  return { body, copy };
}
