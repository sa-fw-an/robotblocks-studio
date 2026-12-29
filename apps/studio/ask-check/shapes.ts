import type { StageColor, StageDrawing, StagePoint } from '../../../plugins/stage/services';

/** A colour on the screen: red, green and blue, each 0 to 255. */
export type Rgb = readonly [number, number, number];

/** One thing drawn. Lines that go on from each other in one colour are one shape. */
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
  return last.color.join() === next.color.join() && distance(start, end) < SAME_POINT;
}

/** Every drawing as shapes, joining a line to the one before when it goes on from its end in the same colour. */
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
  const [first] = kept;
  const last = kept.at(-1);
  if (kept.length > 1 && first && last && distance(first, last) < SAME_POINT) kept.pop();
  return kept;
}

function isClosed({ kind, points }: Shape): boolean {
  const [first] = points;
  const last = points.at(-1);
  if (first === undefined || last === undefined) return false;
  return kind === 'fill' || distance(first, last) < SAME_POINT;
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
type ColorRule = { hues?: readonly Range[]; strength?: Range; light: Range };

// Hue in degrees, strength (from grey to full colour) and light from 0 to 1. Neighbours overlap, since people name colours loosely.
const COLOR_RULES = {
  red: {
    hues: [
      [0, 18],
      [338, 360],
    ],
    strength: [0.4, 1],
    light: [0.2, 0.75],
  },
  orange: { hues: [[12, 46]], strength: [0.5, 1], light: [0.35, 0.8] },
  yellow: { hues: [[38, 70]], strength: [0.4, 1], light: [0.35, 0.92] },
  green: { hues: [[70, 172]], strength: [0.15, 1], light: [0.1, 0.85] },
  blue: { hues: [[175, 260]], strength: [0.2, 1], light: [0.1, 0.92] },
  purple: { hues: [[245, 325]], strength: [0.15, 1], light: [0.1, 0.85] },
  pink: {
    hues: [
      [290, 360],
      [0, 15],
    ],
    strength: [0.3, 1],
    light: [0.5, 0.95],
  },
  brown: { hues: [[8, 48]], strength: [0.2, 1], light: [0.1, 0.55] },
  white: { light: [0.88, 1] },
  dark: { light: [0, 0.3] },
} as const satisfies Record<string, ColorRule>;

/** A colour's name as people say it. `dark` is black or any colour near it. */
export type ColorName = keyof typeof COLOR_RULES;

function hueOf([red, green, blue]: Rgb, most: number, spread: number): number {
  if (spread === 0) return 0;
  if (most === red) return (60 * ((green - blue) / spread) + 360) % 360;
  if (most === green) return 60 * ((blue - red) / spread) + 120;
  return 60 * ((red - green) / spread) + 240;
}

function isWithin(value: number, [least, most]: Range): boolean {
  return value >= least && value <= most;
}

/** Whether people would call this colour by this name. */
export function isColor(color: Rgb, name: ColorName): boolean {
  const { hues, strength, light }: ColorRule = COLOR_RULES[name];
  const most = Math.max(...color);
  const least = Math.min(...color);
  const lightness = (most + least) / 510;
  const spread = most - least;
  const isEnd = lightness === 0 || lightness === 1;
  // Rounding can take a full colour a hair over 1.
  const colorStrength = isEnd ? 0 : Math.min(1, spread / 255 / (1 - Math.abs(2 * lightness - 1)));
  const hue = hueOf(color, most, spread);
  if (!isWithin(lightness, light)) return false;
  if (strength !== undefined && !isWithin(colorStrength, strength)) return false;
  return hues === undefined || hues.some((range) => isWithin(hue, range));
}
