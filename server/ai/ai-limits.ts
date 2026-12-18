import { callerGroup } from '../caller-group.ts';
import type { Environment } from '../config.ts';
import { makeRateLimit } from '../rate-limit.ts';

/** How much the AI tools may be asked: by one caller in a minute and in a day, and by everyone in a day. */
export type AiLimits = { perMinute: number; perCallerDaily: number; dailyTotal: number };

/** Why a caller may not ask now, as a word safe to send to the app. */
type LimitProblem = 'too-many' | 'too-many-today' | 'all-used-today';

/** Counts one ask when the caller may make it, or says why they may not. */
export type CheckLimit = (callerAddress: string) => LimitProblem | undefined;

// Enough for a learner who asks again and again, too few to run up a big bill. A script can claim
// to be any page, so these counts are what stop one from using up the day for every learner.
const DEFAULT_LIMITS: AiLimits = { perMinute: 10, perCallerDaily: 100, dailyTotal: 500 };
const MINUTE_MS = 60_000;

function readCount(text: string | undefined, name: string, fallback: number): number {
  if (text === undefined || text.trim() === '') return fallback;
  const count = Number(text);
  if (!Number.isInteger(count) || count < 1) {
    throw new Error(`${name} must be a whole number above 0, not "${text}"`);
  }
  return count;
}

/** The limits from AI_PER_MINUTE, AI_PER_CALLER_DAILY and AI_DAILY_TOTAL, with a default for each left out. */
export function readAiLimits(environment: Environment): AiLimits {
  return {
    perMinute: readCount(environment.AI_PER_MINUTE, 'AI_PER_MINUTE', DEFAULT_LIMITS.perMinute),
    perCallerDaily: readCount(
      environment.AI_PER_CALLER_DAILY,
      'AI_PER_CALLER_DAILY',
      DEFAULT_LIMITS.perCallerDaily,
    ),
    dailyTotal: readCount(environment.AI_DAILY_TOTAL, 'AI_DAILY_TOTAL', DEFAULT_LIMITS.dailyTotal),
  };
}

function dayOf(time: number): string {
  return new Date(time).toISOString().slice(0, 'YYYY-MM-DD'.length);
}

/** Checks and counts each ask: everyone's for the day first, then the caller's for the day, then
 * the caller's in the last minute. Counts start again each day (by UTC) and when the server starts. */
export function makeAiLimit(limits: AiLimits, now: () => number): CheckLimit {
  const isAllowedThisMinute = makeRateLimit({ most: limits.perMinute, windowMs: MINUTE_MS }, now);
  const today = { day: dayOf(now()), total: 0, byCaller: new Map<string, number>() };
  return (callerAddress) => {
    const day = dayOf(now());
    if (day !== today.day) {
      today.day = day;
      today.total = 0;
      today.byCaller.clear();
    }
    const caller = callerGroup(callerAddress);
    const callerCount = today.byCaller.get(caller) ?? 0;
    if (today.total >= limits.dailyTotal) return 'all-used-today';
    if (callerCount >= limits.perCallerDaily) return 'too-many-today';
    if (!isAllowedThisMinute(callerAddress)) return 'too-many';
    today.total += 1;
    today.byCaller.set(caller, callerCount + 1);
    return undefined;
  };
}
