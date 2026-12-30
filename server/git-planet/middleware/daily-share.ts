import type { Request, RequestHandler, Response } from 'express';
import { callerGroup } from '../../caller-group.ts';
import { getGitHost } from '../lib/choose-git-host.ts';
import { textField } from '../lib/request-fields.ts';
import { signedInAccount } from './signed-in.ts';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
// What one account may add to Planet in a day, so no one fills it alone, and all of a class, which shares one address.
const MOST_ACCOUNT_BYTES = 100_000_000;
const MOST_CALLER_BYTES = 400_000_000;
// A body that doesn't say its size counts as the biggest Planet takes.
const UNKNOWN_BODY_BYTES = 10_000_000;

function refuse(res: Response): void {
  res.setHeader('connection', 'close');
  res.status(429).json({ error: 'Too much sent today. Try again tomorrow.' });
}

// The two shares a call uses up: its account's, when someone is signed in, and its caller's.
function sharesOf(req: Request): { name: string; most: number }[] {
  const caller = { name: callerGroup(req.ip ?? ''), most: MOST_CALLER_BYTES };
  const account = signedInAccount(req);
  if (account === undefined) return [caller];
  // No address starts like this, so an account never shares a caller's name.
  return [caller, { name: `account ${String(account.accountId)}`, most: MOST_ACCOUNT_BYTES }];
}

/** Counts the bytes each caller and each account adds in a day: `body` before a body is read, and `copy` for the project a fork copies,
 * named in the `field` its handler reads. */
export function makeDailyShare() {
  let day = 0;
  const usedBy = new Map<string, number>();
  const mayAdd = (req: Request, bytes: number): boolean => {
    const today = Math.floor(Date.now() / ONE_DAY_MS);
    if (today !== day) usedBy.clear();
    day = today;
    const shares = sharesOf(req);
    const usedWith = (name: string) => (usedBy.get(name) ?? 0) + bytes;
    if (shares.some(({ name, most }) => usedWith(name) > most)) return false;
    for (const { name } of shares) usedBy.set(name, usedWith(name));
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
