import { callerGroup } from './caller-group.ts';

/** At most `most` calls from one caller in any `windowMs` milliseconds. */
export type RateRule = { most: number; windowMs: number };

/** Says whether a caller may make one more call now, and counts it when they may. */
export type IsAllowed = (callerAddress: string) => boolean;

// A caller with no call in the window is forgotten, so the list doesn't grow with every caller ever seen.
function forgetQuietCallers(callTimes: Map<string, number[]>, time: number, windowMs: number) {
  for (const [caller, times] of callTimes) {
    if (times.every((at) => at <= time - windowMs)) callTimes.delete(caller);
  }
}

/** Counts each caller's calls in the last window, by `callerGroup`, for routes anyone can call.
 * `callTimes` holds each caller's call times; a test may hand in its own to see who is kept. */
export function makeRateLimit(
  rule: RateRule,
  now: () => number,
  callTimes = new Map<string, number[]>(),
): IsAllowed {
  return (callerAddress) => {
    const caller = callerGroup(callerAddress);
    const time = now();
    const recent = (callTimes.get(caller) ?? []).filter((at) => at > time - rule.windowMs);
    const isAllowed = recent.length < rule.most;
    if (isAllowed) recent.push(time);
    callTimes.set(caller, recent);
    forgetQuietCallers(callTimes, time, rule.windowMs);
    return isAllowed;
  };
}
