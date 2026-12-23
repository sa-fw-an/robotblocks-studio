/** How much there is to share out: to one caller, and to everyone together. */
export type ShareLimits = { perCaller: number; total: number };

/** Something there is only so much of, like memory, shared out among callers. `caller` is their caller group. */
export type Shares = {
  /** Whether this much more fits in the caller's share, and in what everyone has. */
  hasLeft(caller: string, amount: number): boolean;
  /** Counts what a caller takes, or gives back when `amount` is below 0. */
  add(caller: string, amount: number): void;
};

/** Keeps count of what each caller holds. */
export function makeShares(limits: ShareLimits): Shares {
  let total = 0;
  const byCaller = new Map<string, number>();
  const heldBy = (caller: string) => byCaller.get(caller) ?? 0;
  return {
    hasLeft(caller, amount) {
      return heldBy(caller) + amount <= limits.perCaller && total + amount <= limits.total;
    },
    add(caller, amount) {
      total += amount;
      const held = heldBy(caller) + amount;
      if (held > 0) byCaller.set(caller, held);
      else byCaller.delete(caller);
    },
  };
}
