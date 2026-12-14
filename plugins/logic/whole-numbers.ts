/** The biggest whole number that divides both numbers with nothing left over. */
export function greatestCommonDivisor(left: number, right: number): number {
  let bigger = Math.abs(left);
  let smaller = Math.abs(right);
  while (smaller !== 0) {
    const leftOver = bigger % smaller;
    bigger = smaller;
    smaller = leftOver;
  }
  return bigger;
}

/** Yes when both numbers are whole. */
export function areWhole(left: number, right: number): boolean {
  return Number.isInteger(left) && Number.isInteger(right);
}
