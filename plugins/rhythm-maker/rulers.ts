import { addFractions, fractionToNumber, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';

/** One piece of a ruler: how long it lasts, and whether it is silent. */
export type RulerCell = { value: Fraction; isRest: boolean };

/** One ruler: the sound it plays, by full instrument name like `drums.snare` or `sound.violin`, and the pieces it is split into. */
export type Ruler = { sound: string; cells: RulerCell[] };

const DRUM_START = 'drums.';

/** Whether a ruler plays a drum, which a hit plays, rather than an instrument, which plays a pitch. */
export function isDrumRuler(ruler: Ruler): boolean {
  return ruler.sound.startsWith(DRUM_START);
}

/** The ruler's sound as a saved action's name and blocks hold it: a drum by its id, like `snare`, an instrument by its short name, like `violin`. */
export function soundName(ruler: Ruler): string {
  return ruler.sound.slice(ruler.sound.indexOf('.') + 1);
}

// Pieces shorter than 1/256 are refused.
const SHORTEST_BOTTOM = 256;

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

/** How long a ruler lasts, in whole notes. */
export function rulerLength(ruler: Ruler): number {
  return ruler.cells.reduce((total, cell) => total + fractionToNumber(cell.value), 0);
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
