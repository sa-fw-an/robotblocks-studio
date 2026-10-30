import { fractionToNumber } from '@rbs/plugin-api';
import { cellStarts } from './rulers';
import type { Ruler } from './rulers';

/** A point in the circle's picture, in SVG units. */
export type CirclePoint = { x: number; y: number };

/** One ruler's ring: from its inner radius to its outer radius, around the picture's middle. */
export type Ring = { inner: number; outer: number; middle: number };

/** Where one piece sits on its ring: from and to, in turns (0 is the top, 1 is all the way round). */
export type PieceTurns = { from: number; to: number };

// v3 leaves a hole in the middle and a small gap between the rings (rhythmruler.js _getRingGeometry).
const HOLE_SHARE = 0.1;
const OUTER_SHARE = 0.47;
const RING_GAP = 2;

/** The ring of ruler number `index` out of `count`, in a picture `size` wide. As in v3, the first ruler is the innermost. */
export function ringOf(index: number, count: number, size: number): Ring {
  const hole = size * HOLE_SHARE;
  const thickness = (size * OUTER_SHARE - hole - RING_GAP * (count - 1)) / count;
  const inner = hole + index * (thickness + RING_GAP);
  return { inner, outer: inner + thickness, middle: size / 2 };
}

/** Where each piece of a ruler starts and ends, as a share of the whole ruler, so the pieces go once round. */
export function pieceTurns(ruler: Ruler): PieceTurns[] {
  const starts = cellStarts(ruler).map(fractionToNumber);
  const length = starts.at(-1) ?? 0;
  return ruler.cells.map((_cell, piece) => ({
    from: (starts[piece] ?? 0) / length,
    to: (starts[piece + 1] ?? 0) / length,
  }));
}

/** The point at this radius and this many turns clockwise from the top. */
export function pointAt(ring: Ring, radius: number, turns: number): CirclePoint {
  const radians = (turns - 1 / 4) * 2 * Math.PI;
  return {
    x: ring.middle + radius * Math.cos(radians),
    y: ring.middle + radius * Math.sin(radians),
  };
}

// An SVG arc can't draw a whole circle, so the path goes round in two halves.
function arcTo(ring: Ring, radius: number, turns: PieceTurns, isClockwise: boolean): string[] {
  const halfway = pointAt(ring, radius, (turns.from + turns.to) / 2);
  const end = pointAt(ring, radius, isClockwise ? turns.to : turns.from);
  const sweep = isClockwise ? 1 : 0;
  return [
    `A ${radius} ${radius} 0 0 ${sweep} ${halfway.x} ${halfway.y}`,
    `A ${radius} ${radius} 0 0 ${sweep} ${end.x} ${end.y}`,
  ];
}

/** The SVG path of one piece: the part of its ring between its start and its end. */
export function arcPath(ring: Ring, turns: PieceTurns): string {
  const start = pointAt(ring, ring.outer, turns.from);
  const innerEnd = pointAt(ring, ring.inner, turns.to);
  return [
    `M ${start.x} ${start.y}`,
    ...arcTo(ring, ring.outer, turns, true),
    `L ${innerEnd.x} ${innerEnd.y}`,
    ...arcTo(ring, ring.inner, turns, false),
    'Z',
  ].join(' ');
}
