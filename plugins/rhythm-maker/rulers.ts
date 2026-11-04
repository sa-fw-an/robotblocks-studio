import {
  addFractions,
  compareFractions,
  makeFraction,
  multiplyFractions,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';

/** One piece of a ruler: how long it lasts, and whether it is silent. */
export type RulerCell = { value: Fraction; isRest: boolean };

/** One ruler: a drum, by its id like `snare`, and the pieces it is split into. */
export type Ruler = { drum: string; cells: RulerCell[] };

// Pieces shorter than 1/256 are refused.
const SHORTEST_BOTTOM = 256;
// Each tap rounds to the nearest 1/16 note, and a piece that rounds to nothing becomes a 1/32 note.
const TAP_STEPS = 16;
const SHORTEST_TAP = makeFraction(1, 32);

function replaceCells(ruler: Ruler, start: number, count: number, added: RulerCell[]): Ruler {
  return { ...ruler, cells: ruler.cells.toSpliced(start, count, ...added) };
}

/** Tells whether a piece can be split into this many without one shorter than 1/256. */
export function canSplit(ruler: Ruler, cellIndex: number, parts: number): boolean {
  const cell = ruler.cells[cellIndex];
  if (cell === undefined) return false;
  return cell.value.bottom * parts <= SHORTEST_BOTTOM * cell.value.top;
}

/** Splits a piece into equal parts, as a click on the ruler does. Each part keeps its rest. */
export function splitCell(ruler: Ruler, cellIndex: number, parts: number): Ruler {
  const cell = ruler.cells[cellIndex];
  if (cell === undefined || !canSplit(ruler, cellIndex, parts)) return ruler;
  const value = multiplyFractions(cell.value, makeFraction(1, parts));
  const pieces = Array.from({ length: parts }, () => ({ value, isRest: cell.isRest }));
  return replaceCells(ruler, cellIndex, 1, pieces);
}

/** Makes a piece silent, or makes it sound again. */
export function toggleRest(ruler: Ruler, cellIndex: number): Ruler {
  const cell = ruler.cells[cellIndex];
  if (cell === undefined) return ruler;
  return replaceCells(ruler, cellIndex, 1, [{ ...cell, isRest: !cell.isRest }]);
}

/** Joins a piece with the next one, keeping the first one's rest (a tie). */
export function joinWithNext(ruler: Ruler, cellIndex: number): Ruler {
  const cell = ruler.cells[cellIndex];
  const next = ruler.cells[cellIndex + 1];
  if (cell === undefined || next === undefined) return ruler;
  const joined = { value: addFractions(cell.value, next.value), isRest: cell.isRest };
  return replaceCells(ruler, cellIndex, 2, [joined]);
}

// Rounding each tap, not each gap, keeps small misses from adding up as the taps go on.
function pieceUpToTap(used: Fraction, tap: number): Fraction {
  const gap = subtractFractions(makeFraction(Math.round(tap * TAP_STEPS), TAP_STEPS), used);
  return gap.top > 0 ? gap : SHORTEST_TAP;
}

/** Splits a piece where the taps fell, in tap mode. Each tap is in whole notes after the piece starts. */
export function splitByTaps(ruler: Ruler, cellIndex: number, taps: readonly number[]): Ruler {
  const cell = ruler.cells[cellIndex];
  if (cell === undefined) return ruler;
  const values: Fraction[] = [];
  let used = makeFraction(0, 1);
  for (const tap of taps) {
    const gap = pieceUpToTap(used, tap);
    const after = addFractions(used, gap);
    if (compareFractions(after, cell.value) >= 0) break;
    values.push(gap);
    used = after;
  }
  values.push(subtractFractions(cell.value, used));
  const pieces = values.map((value) => ({ value, isRest: false }));
  return replaceCells(ruler, cellIndex, 1, pieces);
}

/** Where each piece starts, in whole notes from the ruler's start, and last of all where the ruler ends. */
export function cellStarts(ruler: Ruler): Fraction[] {
  let start = makeFraction(0, 1);
  const starts = [start];
  for (const cell of ruler.cells) {
    start = addFractions(start, cell.value);
    starts.push(start);
  }
  return starts;
}
