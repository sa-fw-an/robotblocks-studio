import type { StagePoint } from '../stage/services';
import type { Move } from './moving';

// Arcs and curves are sent to the stage as many short straight moves (StageDrawing 'line').
const ARC_STEP_DEGREES = 5;
// A bezier gets more steps the more it bends, so a big curve stays smooth and a small one stays light.
const FEWEST_BEZIER_STEPS = 12;
const BEZIER_STEPS_PER_ROOT_BEND = 3;
// The most moves in one arc or curve, so a huge angle or place from a file can't freeze the page.
const MOST_STEPS = 10_000;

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
  const wantedSteps = Math.max(1, Math.ceil(Math.abs(angle) / ARC_STEP_DEGREES));
  const stepCount = Math.min(wantedSteps, MOST_STEPS);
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

function distance(from: StagePoint, to: StagePoint): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

// The bend is how much longer the way through the control points is than the straight way.
function bezierStepCount(curve: Bezier): number {
  const { start, control1, control2, end } = curve;
  const throughControls =
    distance(start, control1) + distance(control1, control2) + distance(control2, end);
  const bend = throughControls - distance(start, end);
  const wantedSteps = Math.ceil(Math.sqrt(bend) * BEZIER_STEPS_PER_ROOT_BEND);
  return Math.min(Math.max(FEWEST_BEZIER_STEPS, wantedSteps), MOST_STEPS);
}

/** The moves along a bezier curve from `start` to `end`, pulled towards the two control points. */
export function bezierMoves(curve: Bezier): Move[] {
  const stepCount = bezierStepCount(curve);
  const points: StagePoint[] = [];
  for (let index = 1; index <= stepCount; index++) {
    points.push(bezierPoint(curve, index / stepCount));
  }
  return movesThrough(points, curve.start);
}

/** How long a list of moves is, in steps, added up along the way. */
export function lengthOf(moves: readonly Move[]): number {
  return moves.reduce((total, { dx, dy }) => total + Math.hypot(dx, dy), 0);
}

/** The way a bezier curve faces where it ends: away from control point 2, or from the point before it if the curve ends there. */
export function bezierEndHeading({ start, control1, control2, end }: Bezier): number {
  const from = [control2, control1].find((point) => distance(point, end) > 0) ?? start;
  return toDegrees(Math.atan2(end.x - from.x, end.y - from.y));
}
