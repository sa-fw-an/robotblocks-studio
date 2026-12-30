import { callerGroup } from '../caller-group.ts';
import { readCount } from '../config.ts';
import type { Environment } from '../config.ts';
import { makeRateLimit } from '../rate-limit.ts';

/** How much the AI tools may be asked: by one caller in a minute and in a day; how many calls to the providers everyone's asks may take in a day; and how long one ask may take. */
export type AiLimits = {
  perMinute: number;
  perCallerDaily: number;
  dailyTotal: number;
  secondsPerAsk: number;
};

/** Why a caller may not ask now, as a word safe to send to the app. */
type LimitProblem = 'too-many' | 'too-many-today' | 'all-used-today';

/** Counts one ask when the caller may make it, or says why they may not. */
type CheckLimit = (callerAddress: string) => LimitProblem | undefined;

/** Counts one call to a provider for everyone's day, or says false when the day is used up. One ask can take a few. */
type TakeCall = () => boolean;

/** What keeps the AI tools within their limits. */
export type AiLimit = { checkLimit: CheckLimit; takeCall: TakeCall; secondsPerAsk: number };

/** Who an ask is for: `hungUp` aborts when they stop waiting, `timeUp` when the app soon will, `secondsPerAsk` after the start, and `takeCall` counts each call made for them. */
export type Asker = {
  hungUp: AbortSignal;
  timeUp: AbortSignal;
  secondsPerAsk: number;
  takeCall: TakeCall;
};

// One ask in all, every model and second try included. The app gives up after 370 seconds
// (`plugins/ai/ask-ai.ts`), so the server's own answer still gets there: change both together.
const MOST_SECONDS_PER_ASK = 360;

/** The asker of one call to a route. Its time starts now. */
export function makeAsker(hungUp: AbortSignal, { takeCall, secondsPerAsk }: AiLimit): Asker {
  return { hungUp, timeUp: AbortSignal.timeout(secondsPerAsk * 1_000), secondsPerAsk, takeCall };
}

// Enough for a learner who asks again and again, too few to run up a big bill. A script can claim
// to be any page, so these counts are what stop one from using up the day for every learner.
const DEFAULT_LIMITS: AiLimits = {
  perMinute: 10,
  perCallerDaily: 100,
  dailyTotal: 500,
  secondsPerAsk: MOST_SECONDS_PER_ASK,
};
const MINUTE_MS = 60_000;

function readSecondsPerAsk(text: string | undefined): number {
  const seconds = readCount(text, 'AI_SECONDS_PER_ASK', DEFAULT_LIMITS.secondsPerAsk);
  if (seconds <= MOST_SECONDS_PER_ASK) return seconds;
  const most = String(MOST_SECONDS_PER_ASK);
  throw new Error(`AI_SECONDS_PER_ASK must be ${most} or less: the app stops waiting after that`);
}

/** The limits from AI_PER_MINUTE, AI_PER_CALLER_DAILY, AI_DAILY_TOTAL and AI_SECONDS_PER_ASK, with a default for each left out. */
export function readAiLimits(environment: Environment): AiLimits {
  return {
    perMinute: readCount(environment.AI_PER_MINUTE, 'AI_PER_MINUTE', DEFAULT_LIMITS.perMinute),
    perCallerDaily: readCount(
      environment.AI_PER_CALLER_DAILY,
      'AI_PER_CALLER_DAILY',
      DEFAULT_LIMITS.perCallerDaily,
    ),
    dailyTotal: readCount(environment.AI_DAILY_TOTAL, 'AI_DAILY_TOTAL', DEFAULT_LIMITS.dailyTotal),
    secondsPerAsk: readSecondsPerAsk(environment.AI_SECONDS_PER_ASK),
  };
}

function dayOf(time: number): string {
  return new Date(time).toISOString().slice(0, 'YYYY-MM-DD'.length);
}

/** Checks each ask: everyone's calls for the day first, then the caller's asks for the day, then in the
 * last minute. Counts start again each day (by UTC) and when the server starts. */
export function makeAiLimit(limits: AiLimits, now: () => number): AiLimit {
  const isAllowedThisMinute = makeRateLimit({ most: limits.perMinute, windowMs: MINUTE_MS }, now);
  const today = { day: dayOf(now()), calls: 0, byCaller: new Map<string, number>() };
  const startNewDay = () => {
    const day = dayOf(now());
    if (day === today.day) return;
    today.day = day;
    today.calls = 0;
    today.byCaller.clear();
  };
  const checkLimit: CheckLimit = (callerAddress) => {
    startNewDay();
    const caller = callerGroup(callerAddress);
    const callerCount = today.byCaller.get(caller) ?? 0;
    if (today.calls >= limits.dailyTotal) return 'all-used-today';
    if (callerCount >= limits.perCallerDaily) return 'too-many-today';
    if (!isAllowedThisMinute(callerAddress)) return 'too-many';
    today.byCaller.set(caller, callerCount + 1);
    return undefined;
  };
  const takeCall = () => {
    startNewDay();
    if (today.calls >= limits.dailyTotal) return false;
    today.calls += 1;
    return true;
  };
  return { checkLimit, takeCall, secondsPerAsk: limits.secondsPerAsk };
}
