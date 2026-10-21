import type { Shape } from '@rbs/plugin-api';
import {
  ARM_WIDTH,
  CORNER_RADIUS,
  END_POINT_DEPTH,
  NOSE_RADIUS,
  NOTCH_DEPTH,
  NOTCH_WIDTH,
  NOTCH_X,
  PLUG_HEIGHT,
  PLUG_WIDTH,
  ROW_HEIGHT,
  START_CAP_HEIGHT,
} from './geometry';

/** A dent in the right edge where a slot's value plugs in: round for a yes/no slot (04 §9.1). */
export type SocketKind = 'plain' | 'round';

/** The sizes the outline is drawn from. Sizes in, path out: it knows nothing about what a block does (08 §4.1). */
export type OutlinePlan = {
  shape: Shape;
  // The block's own width, without what sits in its slots. A Value's plug is inside it, on the left.
  bodyWidth: number;
  height: number;
  sockets: { top: number; kind: SocketKind }[];
  mouths: { top: number; bottom: number }[];
};

const RADIUS = CORNER_RADIUS;
const CAP_END_X = 60;

function arcTo(x: number, y: number): string {
  return `A ${RADIUS} ${RADIUS} 0 0 1 ${x} ${y}`;
}

// The notch on top, going right: the block above locks its tab in here.
function notch(x: number): string {
  return `H ${x} v ${NOTCH_DEPTH} h ${NOTCH_WIDTH} v ${-NOTCH_DEPTH}`;
}

// The tab underneath, going left: it locks into the notch of the block below.
function tab(x: number): string {
  return `H ${x + NOTCH_WIDTH} v ${NOTCH_DEPTH} h ${-NOTCH_WIDTH} v ${-NOTCH_DEPTH}`;
}

function socket(bodyWidth: number, top: number, kind: SocketKind): string {
  const middle = top + ROW_HEIGHT / 2;
  if (kind === 'round') {
    return `V ${middle - NOSE_RADIUS} A ${NOSE_RADIUS} ${NOSE_RADIUS} 0 0 0 ${bodyWidth} ${middle + NOSE_RADIUS}`;
  }
  return `V ${middle - PLUG_HEIGHT / 2} h ${-PLUG_WIDTH} v ${PLUG_HEIGHT} h ${PLUG_WIDTH}`;
}

function mouth(bodyWidth: number, top: number, bottom: number): string {
  return [
    `V ${top}`,
    tab(ARM_WIDTH + NOTCH_X),
    `H ${ARM_WIDTH} V ${bottom}`,
    notch(ARM_WIDTH + NOTCH_X),
    `H ${bodyWidth}`,
  ].join(' ');
}

function rightEdge(plan: OutlinePlan): string {
  const sockets = plan.sockets.map((slot) => socket(plan.bodyWidth, slot.top, slot.kind));
  const mouths = plan.mouths.map((space) => mouth(plan.bodyWidth, space.top, space.bottom));
  return [...sockets, ...mouths].join(' ');
}

// A Start has a pointed cap on top and nothing above it; the others have the notch (04 §4).
function topEdge(plan: OutlinePlan): string {
  const right = plan.bodyWidth - RADIUS;
  if (plan.shape === 'start') {
    const capEnd = Math.min(CAP_END_X, right);
    const capMiddle = (RADIUS + capEnd) / 2;
    return `M 0 ${START_CAP_HEIGHT + RADIUS} ${arcTo(RADIUS, START_CAP_HEIGHT)} Q ${capMiddle} ${-START_CAP_HEIGHT} ${capEnd} ${START_CAP_HEIGHT} H ${right} ${arcTo(plan.bodyWidth, START_CAP_HEIGHT + RADIUS)}`;
  }
  return `M 0 ${RADIUS} ${arcTo(RADIUS, 0)} ${notch(NOTCH_X)} H ${right} ${arcTo(plan.bodyWidth, RADIUS)}`;
}

// Start and End end in a point, so nothing can go below them (04 §4).
function bottomEdge(plan: OutlinePlan): string {
  const hasPoint = plan.shape === 'start' || plan.shape === 'end';
  const bottom = hasPoint ? plan.height - END_POINT_DEPTH : plan.height;
  const corner = `V ${bottom - RADIUS} ${arcTo(plan.bodyWidth - RADIUS, bottom)}`;
  const middle = hasPoint
    ? `H ${NOTCH_X + NOTCH_WIDTH} l ${-NOTCH_WIDTH / 2} ${END_POINT_DEPTH} l ${-NOTCH_WIDTH / 2} ${-END_POINT_DEPTH}`
    : tab(NOTCH_X);
  return `${corner} ${middle} H ${RADIUS} ${arcTo(0, bottom - RADIUS)} Z`;
}

// A Value has square corners and a plug on its left; a Yes/No has a round nose instead (04 §9.1).
function valueOutline(plan: OutlinePlan): string {
  const middle = ROW_HEIGHT / 2;
  const plug =
    plan.shape === 'yes-no'
      ? `V ${middle + NOSE_RADIUS} A ${NOSE_RADIUS} ${NOSE_RADIUS} 0 0 1 ${PLUG_WIDTH} ${middle - NOSE_RADIUS}`
      : `V ${middle + PLUG_HEIGHT / 2} h ${-PLUG_WIDTH} v ${-PLUG_HEIGHT} h ${PLUG_WIDTH}`;
  return `M ${PLUG_WIDTH} 0 H ${plan.bodyWidth} ${rightEdge(plan)} V ${plan.height} H ${PLUG_WIDTH} ${plug} Z`;
}

/** Draws a block's outline as one SVG path, from its shape and sizes (08 §4.1). */
export function drawOutline(plan: OutlinePlan): string {
  if (plan.shape === 'value' || plan.shape === 'yes-no') return valueOutline(plan);
  return `${topEdge(plan)} ${rightEdge(plan)} ${bottomEdge(plan)}`;
}
