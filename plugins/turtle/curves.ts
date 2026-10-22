import type { StagePoint } from '../stage/services';
import type { Move } from './moving';

// Arcs and curves are sent to the stage as many short straight moves (StageDrawing 'line').
const ARC_STEP_DEGREES = 5;
const BEZIER_STEPS = 32;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

function movesThrough(points: readonly StagePoint[], start: StagePoint): Move[] {
  let last = start;
  return points.map((point) => {
    const move = { dx: point.x - last.x, dy: point.y - last.y };
    last = point;
    return move;
  });
}

/** The moves of an arc that turns `angle` degrees (more than 0 turns right) round a circle of this radius. */
export function arcMoves(heading: number, angle: number, radius: number): Move[] {
  const side = angle < 0 ? -1 : 1;
  const start = toRadians(heading);
  // The circle's centre, from the turtle: off to its right for a right turn, to its left for a left turn.
  const centre = { x: side * radius * Math.cos(start), y: -side * radius * Math.sin(start) };
  const stepCount = Math.max(1, Math.ceil(Math.abs(angle) / ARC_STEP_DEGREES));
  const points: StagePoint[] = [];
  for (let index = 1; index <= stepCount; index++) {
    const turned = start + toRadians((angle * index) / stepCount);
    points.push({
      x: centre.x - side * radius * Math.cos(turned),
      y: centre.y + side * radius * Math.sin(turned),
    });
  }
  return movesThrough(points, { x: 0, y: 0 });
}

type Bezier = { start: StagePoint; control1: StagePoint; control2: StagePoint; end: StagePoint };

function bezierPoint(curve: Bezier, share: number): StagePoint {
  const rest = 1 - share;
  const weights = [rest ** 3, 3 * rest ** 2 * share, 3 * rest * share ** 2, share ** 3];
  const corners = [curve.start, curve.control1, curve.control2, curve.end];
  let x = 0;
  let y = 0;
  corners.forEach((corner, index) => {
    x += corner.x * (weights[index] ?? 0);
    y += corner.y * (weights[index] ?? 0);
  });
  return { x, y };
}

/** The moves along a bezier curve from `start` to `end`, pulled towards the two control points. */
export function bezierMoves(curve: Bezier): Move[] {
  const points: StagePoint[] = [];
  for (let index = 1; index <= BEZIER_STEPS; index++) {
    points.push(bezierPoint(curve, index / BEZIER_STEPS));
  }
  return movesThrough(points, curve.start);
}

/** The way a bezier curve faces where it ends: from the second control point towards the end, as in v3. */
export function bezierEndHeading(curve: Bezier): number {
  return toDegrees(Math.atan2(curve.end.x - curve.control2.x, curve.end.y - curve.control2.y));
}
