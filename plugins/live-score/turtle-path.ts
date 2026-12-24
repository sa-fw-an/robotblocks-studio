import type { Pose, TurtleMoved } from './read-messages';

/** A point on the stage, in stage units: y goes up. */
type PathPoint = { x: number; y: number };

/** One line a move made, through these points, drawn by the pen or with the pen up. */
export type PathLine = { points: PathPoint[]; isPenDown: boolean };

// An arc is drawn as short straight pieces, each turning this many degrees.
const ARC_STEP_DEGREES = 10;
// The most pieces in one arc, so a huge angle from a file can't freeze the page.
const MOST_ARC_STEPS = 5000;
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
  const wantedSteps = Math.max(1, Math.ceil(Math.abs(angle) / ARC_STEP_DEGREES));
  const stepCount = Math.min(wantedSteps, MOST_ARC_STEPS);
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

/** Lines as SVG path data: those the pen drew, and those the turtle went with its pen up. */
export type PathText = { down: string; up: string };

export const NO_PATH: PathText = { down: '', up: '' };

// Stage y goes up and the screen's goes down, so each y is turned over.
function lineText(line: PathLine): string {
  return `M${line.points.map((point) => `${String(point.x)},${String(-point.y)}`).join('L')}`;
}

/** These lines drawn after a path already drawn. */
export function addToPath(path: PathText, lines: readonly PathLine[]): PathText {
  const textOf = (isPenDown: boolean) =>
    lines
      .filter((line) => line.isPenDown === isPenDown)
      .map(lineText)
      .join('');
  return { down: path.down + textOf(true), up: path.up + textOf(false) };
}

/** The part of the stage a drawing covers. */
export type DrawnArea = { left: number; right: number; bottom: number; top: number };

export const NO_AREA: DrawnArea = {
  left: Infinity,
  right: -Infinity,
  bottom: Infinity,
  top: -Infinity,
};

/** An area grown to cover these lines too. */
export function growArea(area: DrawnArea, lines: readonly PathLine[]): DrawnArea {
  const grown = { ...area };
  for (const { x, y } of lines.flatMap((line) => line.points)) {
    grown.left = Math.min(grown.left, x);
    grown.right = Math.max(grown.right, x);
    grown.bottom = Math.min(grown.bottom, y);
    grown.top = Math.max(grown.top, y);
  }
  return grown;
}

/** The square of the screen, as an SVG `viewBox`, that fits this area with a margin. The screen's y goes down, so y is turned over. */
export function fitViewBox({ left, right, bottom, top }: DrawnArea): string {
  if (left > right) return `0 0 ${String(SMALLEST_SIZE)} ${String(SMALLEST_SIZE)}`;
  const size = Math.max(right - left, top - bottom, SMALLEST_SIZE) * (1 + 2 * MARGIN_SHARE);
  const boxLeft = (left + right) / 2 - size / 2;
  const boxTop = -(top + bottom) / 2 - size / 2;
  return [boxLeft, boxTop, size, size].map(String).join(' ');
}
