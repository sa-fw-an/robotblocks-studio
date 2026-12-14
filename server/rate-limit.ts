/** Counts the calls from each IP address in a window of time. */
export type RateLimit = {
  /** True when this IP address may make one more call now, and counts the call. False when it made too many. */
  isAllowed(ip: string, nowMs: number): boolean;
};

/** A rate limit of at most `most` calls from one IP address in each window of `windowMs` milliseconds. */
export function makeRateLimit(most: number, windowMs: number): RateLimit {
  const windows = new Map<string, { startMs: number; count: number }>();
  return {
    isAllowed(ip, nowMs) {
      const window = windows.get(ip);
      if (window === undefined || nowMs - window.startMs >= windowMs) {
        windows.set(ip, { startMs: nowMs, count: 1 });
        return true;
      }
      if (window.count >= most) return false;
      window.count += 1;
      return true;
    },
  };
}
