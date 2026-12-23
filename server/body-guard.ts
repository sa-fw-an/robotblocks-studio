import type { RequestHandler } from 'express';
import { callerGroup } from './caller-group.ts';
import { writeJson } from './json.ts';
import type { Reply } from './json.ts';

/** How many bytes of bodies may be in memory at once: from one caller, and from everyone. */
export type BodyLimits = { perCaller: number; total: number };

// Each body is held in memory while it is read. Without these, a few hundred big ones at once stop the server.
const DEFAULT_LIMITS: BodyLimits = { perCaller: 50_000_000, total: 200_000_000 };
// A body that doesn't say its size counts as the biggest any route takes.
const UNKNOWN_BODY_BYTES = 10_000_000;
const BUSY: Reply = { status: 503, body: { error: 'busy' } };

function bodyBytes(headers: { 'content-length'?: string; 'transfer-encoding'?: string }): number {
  if (headers['transfer-encoding'] !== undefined) return UNKNOWN_BODY_BYTES;
  return Math.min(Number(headers['content-length'] ?? 0), UNKNOWN_BODY_BYTES);
}

/** Answers 503 to a call whose body would take the bodies in memory over the limits. */
export function guardBodies(limits: BodyLimits = DEFAULT_LIMITS): RequestHandler {
  let total = 0;
  const byCaller = new Map<string, number>();
  return (request, response, next) => {
    const bytes = bodyBytes(request.headers);
    if (bytes === 0) {
      next();
      return;
    }
    const caller = callerGroup(request.ip ?? '');
    const callerBytes = (byCaller.get(caller) ?? 0) + bytes;
    if (total + bytes > limits.total || callerBytes > limits.perCaller) {
      response.setHeader('connection', 'close');
      writeJson(response, BUSY, {});
      return;
    }
    total += bytes;
    byCaller.set(caller, callerBytes);
    response.on('close', () => {
      total -= bytes;
      const left = (byCaller.get(caller) ?? bytes) - bytes;
      if (left === 0) byCaller.delete(caller);
      else byCaller.set(caller, left);
    });
    next();
  };
}
