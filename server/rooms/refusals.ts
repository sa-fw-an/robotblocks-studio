import { callerGroup } from '../caller-group.ts';
import type { RateRule } from '../rate-limit.ts';

/** Counts the calls refused to each caller group, to turn one away once it has too many. */
export type Refusals = {
  add(callerAddress: string): void;
  /** Takes one back that was counted too early. */
  takeBack(callerAddress: string): void;
  hasTooMany(callerAddress: string): boolean;
};

/** Counts refused calls. Every count starts again together when a window of time is over. */
export function makeRefusals(rule: RateRule, now: () => number): Refusals {
  const counts = new Map<string, number>();
  let windowStart = now();
  const countOf = (caller: string) => {
    if (now() - windowStart >= rule.windowMs) {
      counts.clear();
      windowStart = now();
    }
    return counts.get(caller) ?? 0;
  };
  return {
    add(callerAddress) {
      const caller = callerGroup(callerAddress);
      counts.set(caller, countOf(caller) + 1);
    },
    takeBack(callerAddress) {
      const caller = callerGroup(callerAddress);
      // The window it was counted in may be over.
      counts.set(caller, Math.max(0, countOf(caller) - 1));
    },
    hasTooMany(callerAddress) {
      return countOf(callerGroup(callerAddress)) >= rule.most;
    },
  };
}
