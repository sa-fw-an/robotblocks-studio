import type { MeasureText } from '../editor/layout-types';
import { wedgeAngles, wedgeMiddle } from './wedge-shape';
import type { Ring } from './wedge-shape';

/** How a wedge's word is drawn: on one or two lines, at a font size in px, turned by some degrees. */
export type WordFit = { lines: string[]; fontSize: number; turn: number };

/** Which wedge a word goes in, and whether it lies flat or runs along the radius. */
export type WedgePlace = { ring: Ring; index: number; count: number; isRadial: boolean };

const SMALLEST_FONT_PX = 12;
/** The font sizes a ring's words may take, largest first, in px. */
export const FONT_SIZES_PX = [15, 14, 13, SMALLEST_FONT_PX];
const LINE_HEIGHT = 1.2;
// Room kept between a word and its wedge's edges, so it never touches the gap.
const EDGE_ROOM_PX = 4;
// The picked word is bold, a little wider than the plain width the measure gives.
const BOLD_WIDTH = 1.1;
const DEGREES_PER_RADIAN = 180 / Math.PI;

type Point = { x: number; y: number };
type Box = { left: number; right: number; top: number; bottom: number };
type Edges = { start: number; end: number };

function corners(box: Box): Point[] {
  return [
    { x: box.left, y: box.top },
    { x: box.right, y: box.top },
    { x: box.left, y: box.bottom },
    { x: box.right, y: box.bottom },
  ];
}

// Measured from the ring's centre. The hole is round, so the box's nearest point must stay out of it.
function isInsideRingBand(ring: Ring, box: Box): boolean {
  const nearestX = Math.min(Math.max(0, box.left), box.right);
  const nearestY = Math.min(Math.max(0, box.top), box.bottom);
  const isFarEnough = Math.hypot(nearestX, nearestY) >= ring.inner + EDGE_ROOM_PX;
  const isNearEnough = corners(box).every(
    (corner) => Math.hypot(corner.x, corner.y) <= ring.outer - EDGE_ROOM_PX,
  );
  return isFarEnough && isNearEnough;
}

// How far a point is past the line from the centre at this angle, going clockwise.
function distancePast(angle: number, point: Point): number {
  return Math.cos(angle) * point.y - Math.sin(angle) * point.x;
}

function isBetweenEdges(edges: Edges | undefined, box: Box): boolean {
  if (edges === undefined) return true;
  return corners(box).every(
    (corner) =>
      distancePast(edges.start, corner) >= EDGE_ROOM_PX &&
      distancePast(edges.end, corner) <= -EDGE_ROOM_PX,
  );
}

// A word along the radius is checked as if its wedge pointed right, so its box lies flat too.
function wedgeEdges(place: WedgePlace): Edges | undefined {
  if (place.count === 1) return undefined;
  const { start, end } = wedgeAngles(place.index, place.count);
  if (!place.isRadial) return { start, end };
  const half = (end - start) / 2;
  return { start: -half, end: half };
}

function wordMiddle(place: WedgePlace): Point {
  const ring = { center: 0, inner: place.ring.inner, outer: place.ring.outer };
  if (place.isRadial) return { x: (ring.inner + ring.outer) / 2, y: 0 };
  return wedgeMiddle(ring, place.index, place.count);
}

// Words on the left half turn the other way round, so they are never upside down.
function radialTurn(place: WedgePlace): number {
  const { start, end } = wedgeAngles(place.index, place.count);
  const angle = (start + end) / 2;
  const degrees = angle * DEGREES_PER_RADIAN;
  return Math.cos(angle) < 0 ? degrees + 180 : degrees;
}

function fitsAt(place: WedgePlace, fit: WordFit, measure: MeasureText): boolean {
  const width = Math.max(...fit.lines.map((line) => measure(line, fit.fontSize))) * BOLD_WIDTH;
  const height = fit.lines.length * fit.fontSize * LINE_HEIGHT;
  const middle = wordMiddle(place);
  const box = {
    left: middle.x - width / 2,
    right: middle.x + width / 2,
    top: middle.y - height / 2,
    bottom: middle.y + height / 2,
  };
  return isInsideRingBand(place.ring, box) && isBetweenEdges(wedgeEdges(place), box);
}

// Every way to cut the words in two: at a space, or just after a dot or a dash, like `drums.` and `kick`.
function cutsInTwo(word: string): string[][] {
  const cuts: string[][] = [];
  for (let index = 1; index < word.length - 1; index++) {
    const letter = word.charAt(index);
    if (letter === ' ') cuts.push([word.slice(0, index), word.slice(index + 1)]);
    if (letter === '.' || letter === '-') {
      cuts.push([word.slice(0, index + 1), word.slice(index + 1)]);
    }
  }
  return cuts;
}

// Two lines cut where the longer line is shortest. A word with no space, dot or dash never splits.
// Widths grow with the font size, so lines measured at any one size compare fairly.
function twoLines(word: string, measure: MeasureText): string[] | undefined {
  const longest = (lines: string[]) =>
    Math.max(...lines.map((line) => measure(line, SMALLEST_FONT_PX)));
  return cutsInTwo(word).sort((first, second) => longest(first) - longest(second))[0];
}

/** How a word fits inside its wedge at this font size: on one line, else on two. Undefined if neither fits. */
export function fitWedgeWord(
  place: WedgePlace,
  word: string,
  fontSize: number,
  measure: MeasureText,
): WordFit | undefined {
  const turn = place.isRadial ? radialTurn(place) : 0;
  const split = twoLines(word, measure);
  const layouts = split === undefined ? [[word]] : [[word], split];
  for (const lines of layouts) {
    const fit = { lines, fontSize, turn };
    if (fitsAt(place, fit, measure)) return fit;
  }
  return undefined;
}

/** The smallest way to draw a word along the radius, for a wedge too small for any size. */
export function smallestWord(place: WedgePlace, word: string, measure: MeasureText): WordFit {
  const lines = twoLines(word, measure) ?? [word];
  return { lines, fontSize: SMALLEST_FONT_PX, turn: radialTurn(place) };
}
