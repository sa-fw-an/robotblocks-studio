import type { NextFunction, Request, Response } from 'express';
import { fieldOf } from '../../json.ts';
import { hashKey, isSameText } from '../lib/hash.ts';
import { statusOf } from '../lib/http-error.ts';
import { logError } from '../lib/log-error.ts';
import { getGitHost } from '../lib/choose-git-host.ts';
import { textField } from '../lib/request-fields.ts';

// The handler after this writes only to res.locals.repoName, the exact name whose key was checked here.
/** Lets a call through only when `key` fits the project named by `repoName`, or by `forkRepo` for an offer. */
export async function verifyOwner(req: Request, res: Response, next: NextFunction): Promise<void> {
  const repoName = textField(req.body, 'repoName') ?? textField(req.body, 'forkRepo');
  const key = textField(req.body, 'key');
  if (!repoName || !key) {
    res.status(400).json({ error: 'Missing key or RepoName' });
    return;
  }
  try {
    const metaFile = await getGitHost().getFile(repoName, 'metaData.json');
    const hashedKey = fieldOf(JSON.parse(metaFile.text), 'hashedKey');
    if (typeof hashedKey !== 'string' || !isSameText(hashKey(key), hashedKey)) {
      res.status(403).json({ error: 'Invalid key, permission denied' });
      return;
    }
    res.locals.repoName = repoName;
  } catch (error) {
    if (statusOf(error) === 503) {
      res.status(503).json({ error: 'busy' });
      return;
    }
    logError('verifyOwner', error);
    res.status(404).json({ error: 'metaData.json not found or repo invalid' });
    return;
  }
  next();
}

/** `handle`, run only once verifyOwner has let the call through. */
export function forOwner(handle: (req: Request, res: Response) => Promise<void>) {
  return async (req: Request, res: Response): Promise<void> => {
    await verifyOwner(req, res, () => undefined);
    if (res.locals.repoName !== undefined) await handle(req, res);
  };
}
