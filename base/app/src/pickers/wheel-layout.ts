import type { WheelRing, WheelWedge } from '@rbs/plugin-api';
import type { MeasureText } from '../editor/layout-types';
import type { Ring } from './wedge-shape';
import { FONT_SIZES_PX, fitWedgeWord, smallestWord } from './wedge-words';
import type { WordFit } from './wedge-words';

// One wedge, and how its word is drawn.
type WedgeLayout = { wedge: WheelWedge; fit: WordFit };

/** One ring of the wheel, laid out: the ring, its shape, and its wedges. */
export type RingLayout = { ring: WheelRing; shape: Ring; wedges: WedgeLayout[] };

/** The whole wheel, laid out: its rings from the middle outwards, and its outside radius in px. */
export type WheelLayout = { rings: RingLayout[]; radius: number };

/** The middle holds the typed-value box and OK. */
export const MIDDLE_RADIUS_PX = 84;
// Each ring is at least 56 px deep, more than the 44 px touch minimum (08 §11.2).
const RING_DEPTH_PX = 56;
// A ring whose words don't fit grows deeper, a step at a time, up to the deepest.
const DEPTH_STEP_PX = 8;
const DEEPEST_RING_PX = 88;

type RingTry = { shape: Ring; isRadial: boolean; fontSize: number };

// Every word of a ring at one font size, so the ring reads evenly.
function fitRing(ring: WheelRing, given: RingTry, measure: MeasureText) {
  const wedges: WedgeLayout[] = [];
  for (const [index, wedge] of ring.wedges.entries()) {
    const place = { ring: given.shape, index, count: ring.wedges.length, isRadial: given.isRadial };
    const fit = fitWedgeWord(place, wedge.word, given.fontSize, measure);
    if (fit === undefined) return undefined;
    wedges.push({ wedge, fit });
  }
  return wedges;
}

// The ways to try a ring, best first: words flat, then along the radius; big words, then a deeper ring.
function listRingTries(inner: number): RingTry[] {
  const tries: RingTry[] = [];
  for (const isRadial of [false, true]) {
    for (const fontSize of FONT_SIZES_PX) {
      for (let depth = RING_DEPTH_PX; depth <= DEEPEST_RING_PX; depth += DEPTH_STEP_PX) {
        tries.push({ shape: { center: 0, inner, outer: inner + depth }, isRadial, fontSize });
      }
    }
  }
  return tries;
}

// Words lie flat if they can. In a ring too crowded for that, they turn to run along the radius.
function layOutRing(inner: number, ring: WheelRing, measure: MeasureText): RingLayout {
  for (const given of listRingTries(inner)) {
    const wedges = fitRing(ring, given, measure);
    if (wedges !== undefined) return { ring, shape: given.shape, wedges };
  }
  const shape = { center: 0, inner, outer: inner + DEEPEST_RING_PX };
  const count = ring.wedges.length;
  const wedges = ring.wedges.map((wedge, index) => {
    const place = { ring: shape, index, count, isRadial: true };
    return { wedge, fit: smallestWord(place, wedge.word, measure) };
  });
  return { ring, shape, wedges };
}

/** Lays the rings out from the middle outwards. A ring grows deeper until every word fits its wedge. */
export function layOutWheel(rings: readonly WheelRing[], measure: MeasureText): WheelLayout {
  const laidOut: RingLayout[] = [];
  let radius = MIDDLE_RADIUS_PX;
  for (const each of rings) {
    const ring = layOutRing(radius, each, measure);
    laidOut.push(ring);
    radius = ring.shape.outer;
  }
  // The wheel's centre is its radius from the top-left of its view box.
  const centred = laidOut.map((ring) => ({ ...ring, shape: { ...ring.shape, center: radius } }));
  return { rings: centred, radius };
}
