function hasFields(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** True when two values hold the same plain data. The view compares a drawn part's props with it, as every change writes the notes again as new objects. */
export function isSameData(first: unknown, second: unknown): boolean {
  if (first === second) return true;
  if (!hasFields(first) || !hasFields(second)) return false;
  const names = Object.keys(first);
  if (Object.keys(second).length !== names.length) return false;
  return names.every((name) => name in second && isSameData(first[name], second[name]));
}
