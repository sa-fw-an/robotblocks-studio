import express from 'express';
import type { RequestHandler, Router } from 'express';
import { limitOpenCalls } from '../../open-calls.ts';
import { jsonBody } from '../../read-body.ts';
import { handleMe, handleSignOut, makeAccountHandlers } from '../controllers/account.ts';
import { refuseSignedOut } from '../middleware/signed-in.ts';
import { makePasswordCheck } from '../services/check-password.ts';
import { hourlyLimit } from './hourly-limit.ts';

// A name, two passwords or a code. A longer password is refused, not cut.
const ACCOUNT_BODY = jsonBody({ mostBytes: 5_000 });

// The answers hold tokens and recovery codes, which no browser or proxy may keep.
const neverKept: RequestHandler = (_req, res, next) => {
  res.setHeader('cache-control', 'no-store');
  next();
};

/** Planet's account routes, mounted at /api/github/account. A class shares one address, so the limits fit a class. */
export function makeAccountRouter(): Router {
  const router = express.Router();
  const handlers = makeAccountHandlers(makePasswordCheck());
  const make = hourlyLimit(120, 'Too many new accounts from this IP. Limit: 120 per hour.');
  const signIn = hourlyLimit(300, 'Too many sign-ins from this IP. Limit: 300 per hour.');
  const recover = hourlyLimit(60, 'Too many recovery codes from this IP. Limit: 60 per hour.');
  const change = hourlyLimit(60, 'Too many account changes from this IP. Limit: 60 per hour.');
  const read = hourlyLimit(1200, 'Too many calls. Limit: 1200 per hour.');
  // Passwords are checked one at a time. No caller may take the whole line.
  router.use(neverKept, limitOpenCalls({ perCaller: 45, total: 60 }));
  router.post('/signUp', make, ACCOUNT_BODY, handlers.signUp);
  router.post('/signIn', signIn, ACCOUNT_BODY, handlers.signIn);
  router.post('/recover', recover, ACCOUNT_BODY, handlers.recover);
  router.get('/me', read, handleMe);
  // Its body is never read: a caller sending one slowly would hold a place.
  router.post('/signOut', read, handleSignOut);
  router.post('/changePassword', change, refuseSignedOut, ACCOUNT_BODY, handlers.changePassword);
  router.post('/delete', change, refuseSignedOut, ACCOUNT_BODY, handlers.deleteAccount);
  return router;
}
