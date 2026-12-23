/** Says whether one more try is allowed for a key, and forgets its tries once one was right. */
export type GuessLimit = { mayTry(key: string): boolean; reset(key: string): void };

type Tries = { count: number; at: number };

function forgetOld(triesOf: Map<string, Tries>, before: number): void {
  for (const [key, tries] of triesOf) if (tries.at <= before) triesOf.delete(key);
}

/** Each try makes the wait before the next longer. `waits` are the seconds after the first, second and later tries. */
export function makeGrowingWait(waits: readonly number[], now: () => number): GuessLimit {
  const triesOf = new Map<string, Tries>();
  const longest = Math.max(...waits) * 1000;
  const waitAfter = ({ count }: Tries) => (waits[Math.min(count, waits.length) - 1] ?? 0) * 1000;
  return {
    mayTry(key) {
      const time = now();
      // Quiet for twice the longest wait: the waits start small again.
      forgetOld(triesOf, time - 2 * longest);
      const tries = triesOf.get(key);
      if (tries !== undefined && time - tries.at < waitAfter(tries)) return false;
      triesOf.set(key, { count: (tries?.count ?? 0) + 1, at: time });
      return true;
    },
    reset: (key) => triesOf.delete(key),
  };
}

/** At most `most` tries for a key in each `windowMs`, counted from its first. */
export function makeTryBudget(most: number, windowMs: number, now: () => number): GuessLimit {
  const triesOf = new Map<string, Tries>();
  return {
    mayTry(key) {
      const time = now();
      forgetOld(triesOf, time - windowMs);
      const tries = triesOf.get(key) ?? { count: 0, at: time };
      if (tries.count >= most) return false;
      triesOf.set(key, { ...tries, count: tries.count + 1 });
      return true;
    },
    reset: (key) => triesOf.delete(key),
  };
}
