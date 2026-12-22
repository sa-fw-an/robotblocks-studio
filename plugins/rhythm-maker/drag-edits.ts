import {
  addFractions,
  compareFractions,
  fractionToNumber,
  makeFraction,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { canSplit, joinWithNext, splitCell } from './rulers';
import type { Ruler } from './rulers';

/** What a drag along a ruler does: split the piece it starts on, join the pieces it crosses, or move the piece's end. */
export type DragKind = 'split' | 'join' | 'resize';

/** A drag so far: the piece it started on, the piece it is over, and how far it went, in pixels and in whole notes. Backwards is below 0. */
export type PieceDrag = { piece: number; overPiece: number; pixels: number; wholeNotes: number };

const NOTHING = makeFraction(0, 1);
// Each this many pixels of a splitting drag make one more part.
const PIXELS_PER_PART = 24;

/** Moves the end of a piece by some steps of the smallest length, taking them from the next piece or giving them back. A next piece with nothing left is joined. */
export function moveEnd(ruler: Ruler, piece: number, steps: number, smallestLength: number): Ruler {
  const cell = ruler.cells[piece];
  const next = ruler.cells[piece + 1];
  if (cell === undefined || steps === 0) return ruler;
  const by = makeFraction(steps, smallestLength);
  const value = addFractions(cell.value, by);
  if (!isSomeLength(value)) return ruler;
  const cells = ruler.cells.with(piece, { ...cell, value });
  if (next === undefined) return { ...ruler, cells };
  const left = subtractFractions(next.value, by);
  if (!isSomeLength(left)) return joinWithNext(ruler, piece);
  return { ...ruler, cells: cells.with(piece + 1, { ...next, value: left }) };
}

function isSomeLength(value: Fraction): boolean {
  return compareFractions(value, NOTHING) > 0;
}

function splitByDrag(ruler: Ruler, { piece, pixels }: PieceDrag): Ruler {
  let parts = 1 + Math.ceil(Math.abs(pixels) / PIXELS_PER_PART);
  while (parts > 1 && !canSplit(ruler, piece, parts)) parts--;
  return parts === 1 ? ruler : splitCell(ruler, piece, parts);
}

function joinCrossed(ruler: Ruler, { piece, overPiece }: PieceDrag): Ruler {
  const first = Math.min(piece, overPiece);
  let joined = ruler;
  for (let count = Math.abs(overPiece - piece); count > 0; count--) {
    joined = joinWithNext(joined, first);
  }
  return joined;
}

// A drag back past the piece's start leaves it the shortest length it can have.
function resizeByDrag(ruler: Ruler, { piece, wholeNotes }: PieceDrag, smallest: number): Ruler {
  const length = fractionToNumber(ruler.cells[piece]?.value ?? NOTHING);
  const mostBack = 1 - Math.ceil(length * smallest);
  return moveEnd(ruler, piece, Math.max(mostBack, Math.round(wholeNotes * smallest)), smallest);
}

/** The ruler as a drag leaves it. The same drag always gives the same ruler, so it can be drawn while the drag goes on. */
export function dragRuler(
  ruler: Ruler,
  kind: DragKind,
  drag: PieceDrag,
  smallestLength: number,
): Ruler {
  if (kind === 'split') return splitByDrag(ruler, drag);
  if (kind === 'join') return joinCrossed(ruler, drag);
  return resizeByDrag(ruler, drag, smallestLength);
}
