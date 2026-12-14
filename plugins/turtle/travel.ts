import type { StageEdges, StagePoint } from '../stage/services';
import { clipToEdges, wrapAcrossEdges } from './edges';
import type { Segment } from './edges';

/** One straight stretch a turtle went along, in order, and whether its pen drew it there. */
export type TravelPiece = { from: StagePoint; to: StagePoint; isDrawn: boolean };

function lengthOfPiece({ from, to }: Segment): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

/** Whether two stage points are the very same place. */
export function isSamePoint(first: StagePoint, second: StagePoint): boolean {
  return first.x === second.x && first.y === second.y;
}

// Only the part on the stage is drawn: the turtle still goes along the rest, with nothing drawn.
function clippedPieces(run: Segment, edges: StageEdges): TravelPiece[] {
  const clipped = clipToEdges(run, edges);
  if (clipped === undefined) return [{ ...run, isDrawn: false }];
  const pieces = [
    { from: run.from, to: clipped.from, isDrawn: false },
    { ...clipped, isDrawn: true },
    { from: clipped.to, to: run.to, isDrawn: false },
  ];
  return pieces.filter((piece) => piece.isDrawn || lengthOfPiece(piece) > 0);
}

/** The stretches of one straight move, in order. With wrap on, the turtle jumps to the other side at each edge. */
export function travelPieces(
  move: Segment,
  edges: StageEdges,
  modes: { isWrapping: boolean; isPenDown: boolean },
): TravelPiece[] {
  const runs = modes.isWrapping ? wrapAcrossEdges(move, edges) : [move];
  if (!modes.isPenDown) return runs.map((run) => ({ ...run, isDrawn: false }));
  return runs.flatMap((run) => clippedPieces(run, edges));
}

/** How far the turtle went along these stretches, added up. */
export function travelLength(pieces: readonly TravelPiece[]): number {
  return pieces.reduce((total, piece) => total + lengthOfPiece(piece), 0);
}

// A distance before the start or past the end of the stretch gives its start or end.
function pointOn(piece: Segment, distance: number): StagePoint {
  const length = lengthOfPiece(piece);
  const share = length === 0 ? 1 : Math.min(1, Math.max(0, distance / length));
  const { from, to } = piece;
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
}

/** Where the turtle is after going this far along the stretches; `end` once it has gone all the way. */
export function pointAfter(pieces: readonly TravelPiece[], distance: number, end: StagePoint) {
  let left = distance;
  for (const piece of pieces) {
    const length = lengthOfPiece(piece);
    if (left < length) return pointOn(piece, left);
    left -= length;
  }
  return end;
}

// Drawn stretches that meet become one line, so a forward or a whole arc is one line.
function addToLines(lines: StagePoint[][], piece: Segment): void {
  const line = lines.at(-1);
  const end = line?.at(-1);
  if (line !== undefined && end !== undefined && isSamePoint(end, piece.from)) {
    line.push(piece.to);
    return;
  }
  lines.push([piece.from, piece.to]);
}

/** The lines the pen drew between two distances along the stretches. A stretch with no pen breaks the line. */
export function linesAlong(
  pieces: readonly TravelPiece[],
  from: number,
  to: number,
): StagePoint[][] {
  const lines: StagePoint[][] = [];
  let startsAt = 0;
  let isBroken = true;
  for (const piece of pieces) {
    const length = lengthOfPiece(piece);
    const endsAt = startsAt + length;
    // A stretch of no length, like a line that only touches the edge, still draws its dot.
    const isInside = startsAt < to && (endsAt > from || startsAt >= from);
    if (piece.isDrawn && isInside) {
      const part = { from: pointOn(piece, from - startsAt), to: pointOn(piece, to - startsAt) };
      if (isBroken) lines.push([part.from, part.to]);
      else addToLines(lines, part);
    }
    isBroken = !piece.isDrawn || !isInside;
    startsAt = endsAt;
  }
  return lines;
}
