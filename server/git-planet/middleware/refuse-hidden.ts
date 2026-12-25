import type { Request, RequestHandler } from 'express';
import { refuseHiddenHere } from '../lib/answer-failure.ts';
import { getDb, numberOf } from '../lib/db.ts';
import { textField } from '../lib/request-fields.ts';
import { isHiddenHere } from '../services/hide-project.ts';
import { ownerOf } from '../services/project-owners.ts';
import { askToSignIn, signedInAccount } from './signed-in.ts';

function visibilityOf(repoName: string): 'missing' | 'hidden' | 'shown' {
  const row = getDb().prepare('SELECT visible FROM projects WHERE repoName = ?').get(repoName);
  if (row === undefined) return 'missing';
  return numberOf(row, 'visible') === 1 ? 'shown' : 'hidden';
}

/** Lets a call read the project named in `field` only when it is shared on Planet, or the caller's own. */
export function refuseHidden(from: 'query' | 'params' | 'body', field: string): RequestHandler {
  return (req: Request, res, next) => {
    const repoName = textField(req[from], field);
    // Without a name, the handler says what is missing.
    if (!repoName) {
      next();
      return;
    }
    const visibility = visibilityOf(repoName);
    // A name in other capitals can still reach a repo's folder on some disks, so only a listed name goes on.
    if (visibility === 'missing') {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const account = signedInAccount(req);
    if (visibility === 'shown' || (account && account.accountId === ownerOf(repoName))) next();
    // The owner's session may be over, so signing in again may open it.
    else if (account === undefined && req.headers.authorization !== undefined) askToSignIn(res);
    else res.status(404).json({ error: 'not-shared' });
  };
}

/** Lets only the owner of the project in `?repo=` read what was offered to it: an offer holds the save of a remix that
 * its maker may not have shared. */
export const refuseOthersOffers: RequestHandler = (req, res, next) => {
  const repoName = textField(req.query, 'repo');
  const account = signedInAccount(req);
  if (!repoName) next();
  else if (account === undefined) askToSignIn(res);
  else if (account.accountId === ownerOf(repoName)) next();
  else res.status(403).json({ error: 'Not your project' });
};

/** Stops the owner of a project that was hidden after a report from sharing a copy of it instead. */
export function refuseHiddenCopy(field: string): RequestHandler {
  return (req, res, next) => {
    if (isHiddenHere(textField(req.body, field) ?? '')) refuseHiddenHere(res);
    else next();
  };
}
