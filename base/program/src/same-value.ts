// Compares plain data by content, so `{ a: 1 }` is the same as another `{ a: 1 }`.
export function isSameValue(first: unknown, second: unknown): boolean {
  if (first === second) return true;
  if (typeof first !== 'object' || typeof second !== 'object') return false;
  if (first === null || second === null) return false;
  if (Array.isArray(first) !== Array.isArray(second)) return false;

  const firstEntries = Object.entries(first);
  const secondFields = new Map(Object.entries(second));
  if (firstEntries.length !== secondFields.size) return false;
  return firstEntries.every(
    ([field, value]) => secondFields.has(field) && isSameValue(value, secondFields.get(field)),
  );
}
