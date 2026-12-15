/** Yes when both numbers are whole. */
export function areWhole(left: number, right: number): boolean {
  return Number.isInteger(left) && Number.isInteger(right);
}
