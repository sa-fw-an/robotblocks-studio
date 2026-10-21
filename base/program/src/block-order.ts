// Not localeCompare: the order must be the same on every computer (05 §7.4).
export function compareText(first: string, second: string): number {
  if (first === second) return 0;
  return first < second ? -1 : 1;
}
