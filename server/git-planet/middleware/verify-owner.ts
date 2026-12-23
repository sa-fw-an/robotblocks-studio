import type { NextFunction, Request, Response } from 'express';
import { getDb, textOf } from '../lib/db.ts';
import { hashKey, isSameText } from '../lib/hash.ts';
import { textField } from '../lib/request-fields.ts';
import { ownerOf } from '../services/project-owners.ts';
import { askToSignIn, signedInAccount } from './signed-in.ts';

/** Whether `key` is the owner key a project from before accounts was made with. */
export function isOwnerKey(repoName: string, key: string): boolean {
  const row = getDb().prepare('SELECT hashedKey FROM projects WHERE repoName = ?').get(repoName);
  return row !== undefined && isSameText(hashKey(key), textOf(row, 'hashedKey'));
}

const isThere = (repoName: string) =>
  getDb().prepare('SELECT 1 FROM projects WHERE repoName = ?').get(repoName) !== undefined;

function refuse(res: Response, status: number, error: string): void {
  res.status(status).json({ error });
}

/** Lets a call through only from the owner of the project named by `repoName`, or by `forkRepo` for an offer. One from
 * before accounts that nobody claimed opens with its `key`. The handler after this uses only res.locals.repoName. */
export function verifyOwner(req: Request, res: Response, next: NextFunction): void {
  const repoName = textField(req.body, 'repoName') ?? textField(req.body, 'forkRepo');
  if (!repoName) {
    refuse(res, 400, 'Missing RepoName');
    return;
  }
  const owner = ownerOf(repoName);
  if (owner === undefined) {
    if (!isThere(repoName)) refuse(res, 404, 'Project not found');
    else if (!isOwnerKey(repoName, textField(req.body, 'key') ?? '')) {
      refuse(res, 403, 'Invalid key, permission denied');
    } else {
      res.locals.repoName = repoName;
      next();
    }
    return;
  }
  const account = signedInAccount(req);
  if (account === undefined) askToSignIn(res);
  else if (account.accountId !== owner) refuse(res, 403, 'Not your project');
  else {
    res.locals.repoName = repoName;
    next();
  }
}

/** `handle`, run only once verifyOwner has let the call through. */
export function forOwner(handle: (req: Request, res: Response) => Promise<void>) {
  return async (req: Request, res: Response): Promise<void> => {
    verifyOwner(req, res, () => undefined);
    if (res.locals.repoName !== undefined) await handle(req, res);
  };
}
