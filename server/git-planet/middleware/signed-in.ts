import type { Request, RequestHandler, Response } from 'express';
import { findSession } from '../services/sessions.ts';
import type { SignedIn } from '../services/sessions.ts';

const BEARER = /^Bearer ([\w-]{43})$/;

/** The account a call is signed in to by its `Authorization: Bearer` header, or undefined. */
export function signedInAccount(req: Request): SignedIn | undefined {
  const token = BEARER.exec(req.headers.authorization ?? '')?.[1];
  return token === undefined ? undefined : findSession(token);
}

/** Answers a call that needs an account and has none, or one whose session is over. */
export function askToSignIn(res: Response): void {
  res.status(401).json({ error: 'sign-in' });
}

/** Stands before a body is read, so a call from someone not signed in costs nothing. */
export const refuseSignedOut: RequestHandler = (req, res, next) => {
  if (signedInAccount(req) === undefined) askToSignIn(res);
  else next();
};

/** Runs `handle` with the account the call is signed in to. */
export function withAccount(
  handle: (req: Request, res: Response, account: SignedIn) => Promise<void> | void,
) {
  return async (req: Request, res: Response): Promise<void> => {
    const account = signedInAccount(req);
    if (account === undefined) askToSignIn(res);
    else await handle(req, res, account);
  };
}
