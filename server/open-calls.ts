import type { RequestHandler } from 'express';
import { callerGroup } from './caller-group.ts';
import { writeJson } from './json.ts';
import { makeShares } from './shares.ts';
import type { ShareLimits } from './shares.ts';

// The 300 connections one caller's apps may keep open at /events, as many streams of live rooms, and some
// short calls. All callers together are limited by the server's own count of connections.
const DEFAULT_LIMITS: ShareLimits = { perCaller: 700, total: Infinity };

/** Answers 429 to a caller with too many calls open at once, so one can't take every connection there is. */
export function limitOpenCalls(limits: ShareLimits = DEFAULT_LIMITS): RequestHandler {
  const open = makeShares(limits);
  return (request, response, next) => {
    const caller = callerGroup(request.ip ?? '');
    if (!open.hasLeft(caller, 1)) {
      response.setHeader('connection', 'close');
      writeJson(response, { status: 429, body: { error: 'too-many' } }, {});
      return;
    }
    open.add(caller, 1);
    response.on('close', () => {
      open.add(caller, -1);
    });
    next();
  };
}
