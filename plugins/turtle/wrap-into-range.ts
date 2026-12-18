// JavaScript's % keeps the sign of a negative number, so it is added back once to land inside.
/** Wraps a number round into low up to (not including) high, like an angle into 0–360: 370 is 10, -10 is 350. */
export function wrapIntoRange(value: number, low: number, high: number): number {
  // A value already inside is kept as it is: the sums below would add a tiny rounding error to it.
  if (value >= low && value < high) return value;
  const size = high - low;
  return low + ((((value - low) % size) + size) % size);
}
