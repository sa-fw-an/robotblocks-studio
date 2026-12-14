// Enough for a learner who asks again and again, too few to run up a big bill.
const MOST_ASKS_PER_MINUTE = 10;
const MINUTE_MS = 60_000;

// A caller with no ask in the last minute is forgotten, so the list doesn't grow with every caller ever seen.
function forgetQuietCallers(askTimes: Map<string, number[]>, time: number): void {
  for (const [callerAddress, times] of askTimes) {
    if (times.every((at) => at <= time - MINUTE_MS)) askTimes.delete(callerAddress);
  }
}

/** Counts each caller's asks in the last minute. The function it gives says whether one more ask is
 * allowed now. `askTimes` holds each caller's ask times; a test may hand in its own to see who is kept. */
export function makeRateLimit(
  now: () => number,
  askTimes = new Map<string, number[]>(),
): (callerAddress: string) => boolean {
  return (callerAddress) => {
    const time = now();
    const recent = (askTimes.get(callerAddress) ?? []).filter((at) => at > time - MINUTE_MS);
    const isAllowed = recent.length < MOST_ASKS_PER_MINUTE;
    if (isAllowed) recent.push(time);
    askTimes.set(callerAddress, recent);
    forgetQuietCallers(askTimes, time);
    return isAllowed;
  };
}
