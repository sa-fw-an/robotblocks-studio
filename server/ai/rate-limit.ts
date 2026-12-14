// Enough for a learner who asks again and again, too few to run up a big bill.
const MOST_ASKS_PER_MINUTE = 10;
const MINUTE_MS = 60_000;

/** Counts each caller's asks in the last minute. The function it gives says whether one more ask is allowed now. */
export function makeRateLimit(now: () => number): (callerAddress: string) => boolean {
  const askTimes = new Map<string, number[]>();
  return (callerAddress) => {
    const time = now();
    const recent = (askTimes.get(callerAddress) ?? []).filter((at) => at > time - MINUTE_MS);
    const isAllowed = recent.length < MOST_ASKS_PER_MINUTE;
    if (isAllowed) recent.push(time);
    askTimes.set(callerAddress, recent);
    return isAllowed;
  };
}
