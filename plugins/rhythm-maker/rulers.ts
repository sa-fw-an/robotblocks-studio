import { addFractions, makeFraction, multiplyFractions, subtractFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';

/** One piece of a ruler: how long it lasts, and whether it is silent. */
export type RulerCell = { value: Fraction; isRest: boolean };

/** One ruler: a drum, by its id like `snare`, and the pieces it is split into (v3's rhythm ruler). */
export type Ruler = { drum: string; cells: RulerCell[] };

// v3 refuses pieces shorter than 1/256 ("Maximum value of 256 has been exceeded").
const SHORTEST_BOTTOM = 256;
// v3 rounds each gap between taps to the nearest 1/16 note, and a gap that rounds to nothing to a 1/32 note.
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

/** Splits a piece into equal parts, as a click on v3's ruler does. Each part keeps its rest. */
export function splitCell(ruler: Ruler, cellIndex: number, parts: number): Ruler {
  const cell = ruler.cells[cellIndex];
  if (cell === undefined || !canSplit(ruler, cellIndex, parts)) return ruler;
  const value = multiplyFractions(cell.value, makeFraction(1, parts));
  const pieces = Array.from({ length: parts }, () => ({ value, isRest: cell.isRest }));
  return replaceCells(ruler, cellIndex, 1, pieces);
}

/** Makes a piece silent, or makes it sound again (v3's long press). */
export function toggleRest(ruler: Ruler, cellIndex: number): Ruler {
  const cell = ruler.cells[cellIndex];
  if (cell === undefined) return ruler;
  return replaceCells(ruler, cellIndex, 1, [{ ...cell, isRest: !cell.isRest }]);
}

/** Joins a piece with the next one, keeping the first one's rest (v3's tie). */
export function joinWithNext(ruler: Ruler, cellIndex: number): Ruler {
  const cell = ruler.cells[cellIndex];
  const next = ruler.cells[cellIndex + 1];
  if (cell === undefined || next === undefined) return ruler;
  const joined = { value: addFractions(cell.value, next.value), isRest: cell.isRest };
  return replaceCells(ruler, cellIndex, 2, [joined]);
}

function roundToTapStep(wholeNotes: number): Fraction {
  const steps = Math.round(wholeNotes * TAP_STEPS);
  return steps === 0 ? SHORTEST_TAP : makeFraction(steps, TAP_STEPS);
}

/** Splits a piece where the taps fell, as v3's tap mode does. Each tap is in whole notes after the piece starts. */
export function splitByTaps(ruler: Ruler, cellIndex: number, taps: readonly number[]): Ruler {
  const cell = ruler.cells[cellIndex];
  if (cell === undefined) return ruler;
  const values: Fraction[] = [];
  let used = makeFraction(0, 1);
  let last = 0;
  for (const tap of taps) {
    const gap = roundToTapStep(tap - last);
    last = tap;
    const after = addFractions(used, gap);
    if (after.top * cell.value.bottom >= cell.value.top * after.bottom) break;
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
