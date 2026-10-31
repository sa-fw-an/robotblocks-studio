import type { Pose, TurtleMoved } from './read-messages';

/** A point on the stage, in stage units: y goes up. */
type PathPoint = { x: number; y: number };

/** One line a move made, through these points, drawn by the pen or with the pen up. */
export type PathLine = { points: PathPoint[]; isPenDown: boolean };

// An arc is drawn as short straight pieces, each turning this many degrees.
const ARC_STEP_DEGREES = 10;
// Room around the drawing, as a share of its size, so no line sits on the edge.
const MARGIN_SHARE = 0.1;
// A drawing smaller than this, in stage units, is drawn this big, so a dot doesn't fill the box.
const SMALLEST_SIZE = 20;

function pointOf(pose: Pose): PathPoint {
  return { x: pose.x, y: pose.y };
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

// The same circle the turtle's arc goes round: its centre off to the right for a right turn, left for a left turn.
function arcPoints(from: Pose, angle: number, radius: number): PathPoint[] {
  const side = angle < 0 ? -1 : 1;
  const start = toRadians(from.heading);
  const centreX = from.x + side * radius * Math.cos(start);
  const centreY = from.y - side * radius * Math.sin(start);
  const stepCount = Math.max(1, Math.ceil(Math.abs(angle) / ARC_STEP_DEGREES));
  const points = [pointOf(from)];
  for (let index = 1; index <= stepCount; index++) {
    const turned = start + toRadians((angle * index) / stepCount);
    points.push({
      x: centreX - side * radius * Math.cos(turned),
      y: centreY + side * radius * Math.sin(turned),
    });
  }
  return points;
}

// The line a move made on the stage; undefined for a turn, or a move that did not say where it went.
function pathLineOf(move: TurtleMoved): PathLine | undefined {
  const { from, to, isPenDown } = move;
  if (from === undefined || to === undefined) return undefined;
  if (move.kind === 'arc' && move.angle !== undefined && move.radius !== undefined) {
    return { points: arcPoints(from, move.angle, move.radius), isPenDown };
  }
  if (from.x === to.x && from.y === to.y) return undefined;
  return { points: [pointOf(from), pointOf(to)], isPenDown };
}

/** The lines these moves made, in the order they ran. */
export function pathLinesOf(moves: readonly TurtleMoved[]): PathLine[] {
  return moves.flatMap((move) => pathLineOf(move) ?? []);
}

/** The square of the screen, as an SVG `viewBox`, that fits all these lines with a margin. The screen's y goes down, so y is turned over. */
export function fitViewBox(lines: readonly PathLine[]): string {
  const points = lines.flatMap((line) => line.points);
  if (points.length === 0) return `0 0 ${String(SMALLEST_SIZE)} ${String(SMALLEST_SIZE)}`;
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => -point.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(...xs) - left;
  const height = Math.max(...ys) - top;
  const size = Math.max(width, height, SMALLEST_SIZE) * (1 + 2 * MARGIN_SHARE);
  const boxLeft = left + width / 2 - size / 2;
  const boxTop = top + height / 2 - size / 2;
  return [boxLeft, boxTop, size, size].map(String).join(' ');
}
