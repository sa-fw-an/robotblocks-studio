/** How much there is to share out: to one caller, and to everyone together. */
export type ShareLimits = { perCaller: number; total: number };

/** Something there is only so much of, like memory, shared out among callers. */
export type Shares = {
  /** Takes some for a caller, or says false when there is not enough left for them. */
  take(caller: string, amount: number): boolean;
  giveBack(caller: string, amount: number): void;
};

/** Keeps count of what each caller holds. `caller` is their caller group. */
export function makeShares(limits: ShareLimits): Shares {
  let total = 0;
  const byCaller = new Map<string, number>();
  return {
    take(caller, amount) {
      const callerTotal = (byCaller.get(caller) ?? 0) + amount;
      if (callerTotal > limits.perCaller || total + amount > limits.total) return false;
      total += amount;
      byCaller.set(caller, callerTotal);
      return true;
    },
    giveBack(caller, amount) {
      total -= amount;
      const left = (byCaller.get(caller) ?? 0) - amount;
      if (left > 0) byCaller.set(caller, left);
      else byCaller.delete(caller);
    },
  };
}
