// Each mark sits in the eighth of the volume range that sheet music writes it for, so a song
// exported with its marks reads back with the same marks. mf is music's starting volume.
const MARK_VOLUMES = new Map([
  ['ppp', 10],
  ['pp', 20],
  ['p', 30],
  ['mp', 40],
  ['mf', 50],
  ['f', 65],
  ['ff', 80],
  ['fff', 95],
]);

/** The volume, 0 to 100, a dynamics mark like `mf` plays at, or undefined for a word that is no such mark. */
export function volumeOf(mark: string): number | undefined {
  return MARK_VOLUMES.get(mark);
}
