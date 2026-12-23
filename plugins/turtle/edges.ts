import type { StageEdges, StagePoint } from '../stage/services';
import { wrapIntoRange } from './wrap-into-range';

/** A straight piece of a line, from one point to another. */
export type Segment = { from: StagePoint; to: StagePoint };

// A huge move with wrap on would cross the stage again and again; past this many crossings the
// rest is skipped, so the page never freezes.
const MOST_CROSSINGS = 100;

function pointAlong(from: StagePoint, dx: number, dy: number, share: number): StagePoint {
  return { x: from.x + dx * share, y: from.y + dy * share };
}

/** The part of a straight move that is on the stage, or undefined if none of it is. */
export function clipToEdges(segment: Segment, edges: StageEdges): Segment | undefined {
  const { from, to } = segment;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // For each edge: how fast the move heads out past it, and how much room there is before it.
  const checks = [
    { outward: -dx, room: from.x - edges.left },
    { outward: dx, room: edges.right - from.x },
    { outward: -dy, room: from.y - edges.bottom },
    { outward: dy, room: edges.top - from.y },
  ];
  // Shares of the move, 0 at its start and 1 at its end: each edge can only push them closer together.
  let enter = 0;
  let leave = 1;
  for (const { outward, room } of checks) {
    if (outward === 0 && room < 0) return undefined;
    if (outward < 0) enter = Math.max(enter, room / outward);
    if (outward > 0) leave = Math.min(leave, room / outward);
  }
  if (enter > leave) return undefined;
  return { from: pointAlong(from, dx, dy, enter), to: pointAlong(from, dx, dy, leave) };
}

/** Where a point lands when the stage wraps round: off one side, on at the other. */
export function wrapPoint(point: StagePoint, edges: StageEdges): StagePoint {
  return {
    x: wrapIntoRange(point.x, edges.left, edges.right),
    y: wrapIntoRange(point.y, edges.bottom, edges.top),
  };
}

// How much of a move along one axis fits before it reaches an edge: 1 or more means all of it.
function shareBeforeEdge(position: number, move: number, low: number, high: number): number {
  if (move > 0) return (high - position) / move;
  if (move < 0) return (low - position) / move;
  return Infinity;
}

// Cut at each edge, the rest goes on from the opposite edge in the same direction.
/** A straight move with wrap on: each time it reaches an edge, it carries on from the other side. */
export function wrapAcrossEdges(segment: Segment, edges: StageEdges): Segment[] {
  const pieces: Segment[] = [];
  let start = wrapPoint(segment.from, edges);
  let dx = segment.to.x - segment.from.x;
  let dy = segment.to.y - segment.from.y;
  for (let crossing = 0; crossing < MOST_CROSSINGS; crossing++) {
    const shareX = shareBeforeEdge(start.x, dx, edges.left, edges.right);
    const shareY = shareBeforeEdge(start.y, dy, edges.bottom, edges.top);
    const share = Math.min(shareX, shareY);
    if (share >= 1) {
      pieces.push({ from: start, to: pointAlong(start, dx, dy, 1) });
      return pieces;
    }
    // Going back over the edge it stands on, the turtle jumps first: a piece of no length would draw a dot.
    if (share > 0) pieces.push({ from: start, to: pointAlong(start, dx, dy, share) });
    // Jump to the opposite edge exactly, so rounding never leaves the turtle just inside.
    start = pointAlong(start, dx, dy, share);
    if (shareX === share) start.x = dx > 0 ? edges.left : edges.right;
    if (shareY === share) start.y = dy > 0 ? edges.bottom : edges.top;
    dx *= 1 - share;
    dy *= 1 - share;
  }
  return pieces;
}
