import type { IncomingMessage } from 'node:http';
import type { RequestHandler } from 'express';
import { callerGroup } from './caller-group.ts';
import { makeShares } from './shares.ts';
import type { ShareLimits } from './shares.ts';

// Without these, a few hundred big bodies at once fill the memory and stop the server.
const DEFAULT_LIMITS: ShareLimits = { perCaller: 50_000_000, total: 200_000_000 };

/** Counts more bytes of a call's body, or says false when there is no memory for them. */
type CountBytes = (bytes: number) => boolean;

const counters = new WeakMap<IncomingMessage, CountBytes>();

/** Counts each call's body bytes as they come in, until its answer is sent. A call that only says it will send many counts for nothing. */
export function guardBodies(limits: ShareLimits = DEFAULT_LIMITS): RequestHandler {
  const memory = makeShares(limits);
  return (request, response, next) => {
    const caller = callerGroup(request.ip ?? '');
    let heldBytes = 0;
    counters.set(request, (bytes) => {
      if (!memory.hasLeft(caller, bytes)) return false;
      memory.add(caller, bytes);
      heldBytes += bytes;
      return true;
    });
    response.on('close', () => {
      counters.delete(request);
      memory.add(caller, -heldBytes);
    });
    next();
  };
}

/** Whether there is memory for `bytes` more of this call's body. Counts them when there is. */
export function hasMemoryFor(request: IncomingMessage, bytes: number): boolean {
  return counters.get(request)?.(bytes) ?? true;
}
