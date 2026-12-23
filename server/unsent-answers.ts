import type { Response } from 'express';
import { callerGroup } from './caller-group.ts';
import { makeShares } from './shares.ts';
import type { ShareLimits } from './shares.ts';

const SECOND_MS = 1000;
// A reader that takes nothing for this long is cut off, and so is one that isn't done after the longest time.
// A big save on a slow line still fits.
const UNREAD_ANSWER_MS = 30 * SECOND_MS;
const LONGEST_ANSWER_MS = 120 * SECOND_MS;

/** The answers that callers have not taken yet: each one stays in memory until its caller has read it. */
export type UnsentAnswers = {
  /** Whether so much is still unread that this caller gets no more big answers now. */
  isFullFor(response: Response): boolean;
  /** Counts an answer until it is taken, and cuts off a reader that is too slow. */
  hold(response: Response, bytes: number): void;
};

/** Counts unsent answers, so callers who ask for big ones and read them slowly can't fill the memory. */
export function countUnsentAnswers(limits: ShareLimits): UnsentAnswers {
  const memory = makeShares(limits);
  const callerOf = (response: Response) => callerGroup(response.req.ip ?? '');
  return {
    isFullFor(response) {
      return !memory.hasLeft(callerOf(response), 1);
    },
    hold(response, bytes) {
      // The caller hung up before the answer was ready: nobody will read it, and no `close` comes any more.
      if (response.destroyed) return;
      const caller = callerOf(response);
      memory.add(caller, bytes);
      // Node closes the connection when nothing moves for this long, or twice as long for a big answer.
      response.setTimeout(UNREAD_ANSWER_MS);
      const cutOff = setTimeout(() => response.destroy(), LONGEST_ANSWER_MS).unref();
      response.on('close', () => {
        clearTimeout(cutOff);
        memory.add(caller, -bytes);
      });
    },
  };
}
