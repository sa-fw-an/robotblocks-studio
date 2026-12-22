import { addFractions, fractionToNumber, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { isLongEnough, tupletCount } from './grid';
import type { Grid, GridColumn } from './grid';

// Change length offers the whole note down to the 1/32 note, each also dotted (half as long again).
const PLAIN_BOTTOMS = [1, 2, 4, 8, 16, 32];

/** The note values a column can change to: 1, dotted 1, 1/2, dotted 1/2 … 1/32, dotted 1/32. */
export const NOTE_LENGTHS: readonly Fraction[] = PLAIN_BOTTOMS.flatMap((bottom) => [
  makeFraction(1, bottom),
  makeFraction(3, bottom * 2),
]);

/** A tuplet in the grid: its first column, how many notes it has, and the time they share. */
export type Tuplet = { start: number; count: number; total: Fraction };

// A note of a tuplet has a value like 1/12, the note of a triplet.
function isInTuplet(column: GridColumn): boolean {
  return tupletCount(column.value) > 1;
}

// A tuplet is the shortest run of tuplet notes that fills a plain note value, like three 1/12
// notes filling a 1/4. A run cut short by a plain note ends there.
function tupletFrom(columns: readonly GridColumn[], start: number, first: Fraction): Tuplet {
  let total = first;
  let count = 1;
  while (tupletCount(total) > 1) {
    const next = columns[start + count];
    if (next === undefined || !isInTuplet(next)) break;
    total = addFractions(total, next.value);
    count += 1;
  }
  return { start, count, total };
}

/** The tuplet this column is a note of, or undefined for a plain note. */
export function findTuplet(grid: Grid, columnIndex: number): Tuplet | undefined {
  let start = 0;
  while (start <= columnIndex) {
    const column = grid.columns[start];
    if (column === undefined) return undefined;
    if (!isInTuplet(column)) {
      start += 1;
      continue;
    }
    const tuplet = tupletFrom(grid.columns, start, column.value);
    if (columnIndex < start + tuplet.count) return tuplet;
    start += tuplet.count;
  }
  return undefined;
}

/** Puts a copy of a column, with its marks and words, right after it. A note of a tuplet copies its whole tuplet, so every tuplet still fills its time. */
export function duplicateColumn(grid: Grid, columnIndex: number): Grid {
  const tuplet = findTuplet(grid, columnIndex);
  const start = tuplet?.start ?? columnIndex;
  const count = tuplet?.count ?? 1;
  const copies = grid.columns.slice(start, start + count);
  if (copies.length === 0) return grid;
  return { ...grid, columns: grid.columns.toSpliced(start + count, 0, ...copies) };
}

/** Gives a column another note value; its marks and words stay. A note of a tuplet keeps its value: its tuplet's count changes it. */
export function changeLength(grid: Grid, columnIndex: number, value: Fraction): Grid {
  const column = grid.columns[columnIndex];
  if (column === undefined || isInTuplet(column)) return grid;
  return { ...grid, columns: grid.columns.with(columnIndex, { ...column, value }) };
}

const LENGTHS_BY_SIZE = NOTE_LENGTHS.toSorted(
  (first, second) => fractionToNumber(first) - fractionToNumber(second),
);

/** The note value closest to this many whole notes. */
export function nearestLength(wholeNotes: number): Fraction {
  const distance = (value: Fraction) => Math.abs(fractionToNumber(value) - wholeNotes);
  return LENGTHS_BY_SIZE.reduce((nearest, value) =>
    distance(value) < distance(nearest) ? value : nearest,
  );
}

/** Makes a note one note value longer or shorter, like 1/4 to dotted 1/4. The longest and shortest stay. */
export function stepLength(grid: Grid, columnIndex: number, isLonger: boolean): Grid {
  const column = grid.columns[columnIndex];
  if (column === undefined) return grid;
  const now = fractionToNumber(column.value);
  const value = isLonger
    ? LENGTHS_BY_SIZE.find((length) => fractionToNumber(length) > now)
    : LENGTHS_BY_SIZE.findLast((length) => fractionToNumber(length) < now);
  return value === undefined ? grid : changeLength(grid, columnIndex, value);
}

/** Tells whether the column's tuplet can hold this many notes without a note shorter than 1/256. */
export function canSetTupletCount(grid: Grid, columnIndex: number, count: number): boolean {
  const tuplet = findTuplet(grid, columnIndex);
  if (tuplet === undefined) return false;
  return isLongEnough(multiplyFractions(tuplet.total, makeFraction(1, count)));
}

/** How many notes with marks or words a new count takes out of the column's tuplet. */
export function countDroppedNotes(grid: Grid, columnIndex: number, count: number): number {
  const tuplet = findTuplet(grid, columnIndex);
  if (tuplet === undefined || count >= tuplet.count) return 0;
  const dropped = grid.columns.slice(tuplet.start + count, tuplet.start + tuplet.count);
  return dropped.filter((column) => column.marked.length > 0 || Boolean(column.lyric)).length;
}

/** Makes the column's tuplet hold this many equal notes in the same time. The first notes keep their marks and words, new notes come empty, and the notes taken away lose theirs. A count of 2, 4 or 8 gives plain notes. */
export function setTupletCount(grid: Grid, columnIndex: number, count: number): Grid {
  const tuplet = findTuplet(grid, columnIndex);
  if (tuplet === undefined || !canSetTupletCount(grid, columnIndex, count)) return grid;
  const value = multiplyFractions(tuplet.total, makeFraction(1, count));
  const old = grid.columns.slice(tuplet.start, tuplet.start + tuplet.count);
  const columns = Array.from({ length: count }, (_unused, index): GridColumn => {
    const kept = old[index];
    return kept === undefined ? { value, marked: [] } : { ...kept, value };
  });
  return { ...grid, columns: grid.columns.toSpliced(tuplet.start, tuplet.count, ...columns) };
}
