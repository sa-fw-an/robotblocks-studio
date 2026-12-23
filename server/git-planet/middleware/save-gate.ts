import type { Request, RequestHandler, Response } from 'express';
import { callerGroup } from '../../caller-group.ts';
import { statusOf } from '../lib/http-error.ts';
import { isUnreadFull, sayBusy } from '../lib/send-read.ts';
import { makeShares } from '../../shares.ts';

// Reading, copying or writing a save holds it in memory many times over, as text, as bytes and as base64.
// So the saves in work at one time are few: four of the biggest, or two hundred small ones.
const MOST_IN_WORK = { perCaller: 20_000_000, total: 40_000_000 };
const BIGGEST_SAVE_BYTES = 10_000_000;
// What even the smallest save costs, with the git programs that run for it.
const LEAST_BYTES = 200_000;

/** The bytes of the save a call will work on. */
type Weigh = (req: Request) => number | Promise<number>;
type Handle = (req: Request, res: Response) => Promise<void>;

const costOf = (bytes: number) => Math.min(Math.max(bytes, LEAST_BYTES), BIGGEST_SAVE_BYTES);

// When a save can't be weighed, like one that is not there, the handler says what is wrong.
async function weighSave(req: Request, weigh: Weigh): Promise<number> {
  try {
    return await weigh(req);
  } catch (error) {
    if (statusOf(error) === 503) throw error;
    return 0;
  }
}

/** Lets only so many bytes of saves be in work at once, from one caller and from all. Nothing waits: the rest get 503. */
export function makeSaveGate() {
  const inWork = makeShares(MOST_IN_WORK);
  const groupOf = (req: Request) => callerGroup(req.ip ?? '');

  /** Stands before a body is read, so no save is taken in while there is no place for it. */
  const checkFirst: RequestHandler = (req, res, next) => {
    const bytes = costOf(Number(req.headers['content-length'] ?? BIGGEST_SAVE_BYTES));
    if (inWork.hasLeft(groupOf(req), bytes)) next();
    else sayBusy(res);
  };

  /** Runs `handle` once there is a place for its save, and keeps the place until the work is done, even when the
   * caller has hung up. */
  const withSave = (weigh: Weigh, handle: Handle): RequestHandler => {
    return async (req, res) => {
      const bytes = costOf(await weighSave(req, weigh));
      const caller = groupOf(req);
      if (isUnreadFull(res) || !inWork.hasLeft(caller, bytes)) {
        sayBusy(res);
        return;
      }
      inWork.add(caller, bytes);
      try {
        await handle(req, res);
      } finally {
        inWork.add(caller, -bytes);
      }
    };
  };
  return { checkFirst, withSave };
}
