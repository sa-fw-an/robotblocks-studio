/** For each key now, where the same key stood before, so a tool can put kept work back: in the same place first, else the first one no other key took. Undefined for a key that is new. */
export function matchKept(
  before: readonly string[],
  now: readonly string[],
): (number | undefined)[] {
  const isSame = (key: string, place: number) => before[place] === key;
  const free = new Set(before.keys());
  now.forEach((key, place) => {
    if (isSame(key, place)) free.delete(place);
  });
  return now.map((key, place) => {
    if (isSame(key, place)) return place;
    const found = [...free].find((old) => isSame(key, old));
    if (found !== undefined) free.delete(found);
    return found;
  });
}
