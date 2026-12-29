import type { StageColor, StageDrawing, StagePoint } from '../../../plugins/stage/services';

/** A color on the screen: red, green and blue, each 0 to 255. */
export type Rgb = readonly [number, number, number];

/** One thing drawn. Lines that go on from each other in one color are one shape. */
export type Shape = {
  kind: 'line' | 'fill' | 'text';
  points: readonly StagePoint[];
  color: Rgb;
  // The run time it is drawn at.
  at: number;
  text?: string;
};

// Closer than this, in stage units, two points count as the same.
const SAME_POINT = 2;
// Turning less than this many degrees is still going straight on, or round a curve.
const LEAST_CORNER = 15;
const ROUND_POINTS = 10;
// How far, as a share of the radius, the points of a circle may be from it.
const ROUND_ENOUGH = 0.06;

function distance(first: StagePoint, second: StagePoint): number {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

type TimedDrawing = { at: number; drawing: StageDrawing };

function shapesOf({ at, drawing }: TimedDrawing, colorOf: (color: StageColor) => Rgb): Shape[] {
  if (drawing.kind === 'clear') return [];
  if (drawing.kind === 'fill') {
    const color = colorOf(drawing.color);
    return drawing.parts.map((points) => ({ kind: 'fill', points, color, at }));
  }
  const color = colorOf(drawing.pen.color);
  if (drawing.kind === 'text') {
    return [{ kind: 'text', points: [drawing.at], color, at, text: drawing.text }];
  }
  return drawing.isGrowing === true ? [] : [{ kind: 'line', points: drawing.points, color, at }];
}

function isGoingOn(last: Shape, next: Shape): boolean {
  const end = last.points.at(-1);
  const start = next.points[0];
  if (start === undefined || end === undefined) return false;
  // A shape back at its first point is whole: what comes next is another one.
  if (last.points.length > 2 && endsMeet(last.points)) return false;
  return last.color.join() === next.color.join() && distance(start, end) < SAME_POINT;
}

/** Every drawing as shapes, joining a line to the one before when it goes on from its end in the same color. */
export function joinLines(
  drawings: readonly TimedDrawing[],
  colorOf: (color: StageColor) => Rgb,
): Shape[] {
  const shapes: Shape[] = [];
  // The last line of each owner, since two turtles can draw at once.
  const lastLines = new Map<string | undefined, Shape>();
  const drawn = drawings.flatMap((timed) =>
    shapesOf(timed, colorOf).map((shape) => ({ owner: timed.drawing.owner, shape })),
  );
  for (const { owner, shape } of drawn) {
    const last = lastLines.get(owner);
    if (shape.kind === 'line' && last !== undefined && isGoingOn(last, shape)) {
      last.points = [...last.points, ...shape.points.slice(1)];
    } else {
      shapes.push(shape);
      if (shape.kind === 'line') lastLines.set(owner, shape);
    }
  }
  return shapes;
}

/** The left, right, bottom and top edge of some points. */
export function edgesOf(points: readonly StagePoint[]) {
  const across = points.map(({ x }) => x);
  const up = points.map(({ y }) => y);
  return {
    left: Math.min(...across),
    right: Math.max(...across),
    bottom: Math.min(...up),
    top: Math.max(...up),
  };
}

// Without points on top of each other, and without the last when it is the first again.
function clearPoints(points: readonly StagePoint[]): StagePoint[] {
  const kept: StagePoint[] = [];
  for (const point of points) {
    const last = kept.at(-1);
    if (last === undefined || distance(last, point) >= SAME_POINT) kept.push(point);
  }
  if (kept.length > 1 && endsMeet(kept)) kept.pop();
  return kept;
}

function endsMeet(points: readonly StagePoint[]): boolean {
  const [first] = points;
  const last = points.at(-1);
  return first !== undefined && last !== undefined && distance(first, last) < SAME_POINT;
}

function isClosed({ kind, points }: Shape): boolean {
  return kind === 'fill' || endsMeet(points);
}

/** Whether a shape is a circle. */
export function isCircle(shape: Shape): boolean {
  const points = clearPoints(shape.points);
  if (!isClosed(shape) || points.length < ROUND_POINTS) return false;
  const { left, right, bottom, top } = edgesOf(points);
  const middle = { x: (left + right) / 2, y: (bottom + top) / 2 };
  const radius = (right - left) / 2;
  return points.every(
    (point) => Math.abs(distance(point, middle) - radius) < radius * ROUND_ENOUGH + SAME_POINT,
  );
}

function headingTo(from: StagePoint, to: StagePoint): number {
  return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
}

/** How many corners a closed shape has, or 0 when it is open or round. */
export function countCorners(shape: Shape): number {
  if (!isClosed(shape) || isCircle(shape)) return 0;
  const points = clearPoints(shape.points);
  return points.filter((point, index) => {
    const before = points.at(index - 1) ?? point;
    const after = points[(index + 1) % points.length] ?? point;
    const turn = Math.abs(headingTo(before, point) - headingTo(point, after)) % 360;
    return Math.min(turn, 360 - turn) >= LEAST_CORNER;
  }).length;
}

type Range = readonly [number, number];
type ColorRule = { hue?: Range; leastStrength?: number; light: Range };

// Hue in degrees, where red is at 0 and may start below it, then strength (from gray to full color) and light, from 0
// to 1. Neighbors overlap, since people name colors loosely. `dark` is black or any color near it.
const COLOR_RULES = {
  red: { hue: [-22, 18], leastStrength: 0.4, light: [0.2, 0.75] },
  orange: { hue: [12, 46], leastStrength: 0.5, light: [0.35, 0.8] },
  yellow: { hue: [38, 70], leastStrength: 0.4, light: [0.35, 0.92] },
  green: { hue: [70, 172], leastStrength: 0.15, light: [0.1, 0.85] },
  blue: { hue: [175, 260], leastStrength: 0.2, light: [0.1, 0.92] },
  purple: { hue: [245, 325], leastStrength: 0.15, light: [0.1, 0.85] },
  brown: { hue: [8, 48], leastStrength: 0.2, light: [0.1, 0.55] },
  white: { light: [0.88, 1] },
  dark: { light: [0, 0.3] },
} as const satisfies Record<string, ColorRule>;

/** A color's name as people say it. */
export type ColorName = keyof typeof COLOR_RULES;

function hueOf([red, green, blue]: Rgb, most: number, spread: number): number {
  if (spread === 0) return 0;
  if (most === red) return ((60 * (green - blue)) / spread + 360) % 360;
  if (most === green) return 60 * ((blue - red) / spread) + 120;
  return 60 * ((red - green) / spread) + 240;
}

function isWithin(value: number, [least, most]: Range): boolean {
  return value >= least && value <= most;
}

/** Whether people would call this color by this name. */
export function isColor(color: Rgb, name: ColorName): boolean {
  const { hue, leastStrength = 0, light }: ColorRule = COLOR_RULES[name];
  const most = Math.max(...color);
  const spread = most - Math.min(...color);
  const lightness = (2 * most - spread) / 510;
  const strength = spread === 0 ? 0 : spread / 255 / (1 - Math.abs(2 * lightness - 1));
  const degrees = hueOf(color, most, spread);
  const hasHue = !hue || isWithin(degrees, hue) || isWithin(degrees - 360, hue);
  return hasHue && strength >= leastStrength && isWithin(lightness, light);
}
