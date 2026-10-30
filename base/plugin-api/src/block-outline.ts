import type { Shape } from '@rbs/plugin-api';
import {
  ARM_WIDTH,
  CORNER_RADIUS,
  END_POINT_DEPTH,
  FOOT_WIDTH,
  MOUTH_CORNER_RADIUS,
  NOSE_RADIUS,
  NOTCH_DEPTH,
  NOTCH_WIDTH,
  NOTCH_X,
  PLUG_HEAD_HEIGHT,
  PLUG_NECK_HEIGHT,
  PLUG_NECK_WIDTH,
  PLUG_WIDTH,
  ROW_HEIGHT,
  START_CAP_HEIGHT,
  VALUE_CORNER_RADIUS,
} from './block-geometry';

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

// An outside corner turns clockwise; a mouth's inside corner turns the other way.
function corner(x: number, y: number): string {
  return `A ${CORNER_RADIUS} ${CORNER_RADIUS} 0 0 1 ${x} ${y}`;
}

function mouthCorner(x: number, y: number): string {
  return `A ${MOUTH_CORNER_RADIUS} ${MOUTH_CORNER_RADIUS} 0 0 0 ${x} ${y}`;
}

// The notch on top, going right: the block above locks its tab in here.
function notch(x: number): string {
  return `H ${x} v ${NOTCH_DEPTH} h ${NOTCH_WIDTH} v ${-NOTCH_DEPTH}`;
}

// The tab underneath, going left: the same size as the notch, so the two outlines lie on each other.
function tab(x: number): string {
  return `H ${x + NOTCH_WIDTH} v ${NOTCH_DEPTH} h ${-NOTCH_WIDTH} v ${-NOTCH_DEPTH}`;
}

// The T-shaped dent going down the right edge at `right`, centred on its row (04 §9.1).
function socket(right: number, top: number, kind: SocketKind): string {
  const middle = top + ROW_HEIGHT / 2;
  if (kind === 'round') {
    return `V ${middle - NOSE_RADIUS} A ${NOSE_RADIUS} ${NOSE_RADIUS} 0 0 0 ${right} ${middle + NOSE_RADIUS}`;
  }
  const neck = right - PLUG_NECK_WIDTH;
  return [
    `V ${middle - PLUG_NECK_HEIGHT / 2} H ${neck}`,
    `V ${middle - PLUG_HEAD_HEIGHT / 2} H ${right - PLUG_WIDTH}`,
    `V ${middle + PLUG_HEAD_HEIGHT / 2} H ${neck}`,
    `V ${middle + PLUG_NECK_HEIGHT / 2} H ${right}`,
  ].join(' ');
}

// The last mouth is closed by a short foot; a mouth with another below it, by a bar as wide as the block (04 §9.1).
function mouth(right: number, space: { top: number; bottom: number }, barRight: number): string {
  const inside = ARM_WIDTH + MOUTH_CORNER_RADIUS;
  return [
    `V ${space.top - CORNER_RADIUS} ${corner(right - CORNER_RADIUS, space.top)}`,
    tab(ARM_WIDTH + NOTCH_X),
    `H ${inside} ${mouthCorner(ARM_WIDTH, space.top + MOUTH_CORNER_RADIUS)}`,
    `V ${space.bottom - MOUTH_CORNER_RADIUS} ${mouthCorner(inside, space.bottom)}`,
    notch(ARM_WIDTH + NOTCH_X),
    `H ${barRight - CORNER_RADIUS} ${corner(barRight, space.bottom + CORNER_RADIUS)}`,
  ].join(' ');
}

// How far right the block reaches at its bottom: the foot, when it has a mouth.
function bottomRight(plan: OutlinePlan): number {
  return plan.mouths.length > 0 ? FOOT_WIDTH : plan.bodyWidth;
}

function rightEdge(plan: OutlinePlan): string {
  const right = plan.bodyWidth;
  const sockets = plan.sockets.map((slot) => socket(right, slot.top, slot.kind));
  const mouths = plan.mouths.map((space, index) => {
    const isLast = index === plan.mouths.length - 1;
    return mouth(right, space, isLast ? FOOT_WIDTH : right);
  });
  return [...sockets, ...mouths].join(' ');
}

// A Start has a pointed cap above its notch and nothing above it; the others have the notch (04 §4).
function topEdge(plan: OutlinePlan): string {
  const right = plan.bodyWidth;
  if (plan.shape === 'start') {
    const top = START_CAP_HEIGHT;
    const cap = `H ${NOTCH_X} L ${NOTCH_X + NOTCH_WIDTH / 2} 0 L ${NOTCH_X + NOTCH_WIDTH} ${top}`;
    return `M 0 ${top + CORNER_RADIUS} ${corner(CORNER_RADIUS, top)} ${cap} H ${right - CORNER_RADIUS} ${corner(right, top + CORNER_RADIUS)}`;
  }
  return `M 0 ${CORNER_RADIUS} ${corner(CORNER_RADIUS, 0)} ${notch(NOTCH_X)} H ${right - CORNER_RADIUS} ${corner(right, CORNER_RADIUS)}`;
}

// Start and End end in a point under the notch, so nothing can go below them (04 §4).
function bottomEdge(plan: OutlinePlan): string {
  const hasPoint = plan.shape === 'start' || plan.shape === 'end';
  const bottom = hasPoint ? plan.height - END_POINT_DEPTH : plan.height;
  const right = bottomRight(plan);
  const middle = hasPoint
    ? `H ${NOTCH_X + NOTCH_WIDTH} L ${NOTCH_X + NOTCH_WIDTH / 2} ${plan.height} L ${NOTCH_X} ${bottom}`
    : tab(NOTCH_X);
  return `V ${bottom - CORNER_RADIUS} ${corner(right - CORNER_RADIUS, bottom)} ${middle} H ${CORNER_RADIUS} ${corner(0, bottom - CORNER_RADIUS)} Z`;
}

// The plug going up the left edge at x = PLUG_WIDTH: a T for a Value, a round nose for a Yes/No (04 §9.1).
function plug(shape: Shape): string {
  const middle = ROW_HEIGHT / 2;
  if (shape === 'yes-no') {
    return `V ${middle + NOSE_RADIUS} A ${NOSE_RADIUS} ${NOSE_RADIUS} 0 0 1 ${PLUG_WIDTH} ${middle - NOSE_RADIUS}`;
  }
  return [
    `V ${middle + PLUG_NECK_HEIGHT / 2} H ${PLUG_WIDTH - PLUG_NECK_WIDTH}`,
    `V ${middle + PLUG_HEAD_HEIGHT / 2} H 0`,
    `V ${middle - PLUG_HEAD_HEIGHT / 2} H ${PLUG_WIDTH - PLUG_NECK_WIDTH}`,
    `V ${middle - PLUG_NECK_HEIGHT / 2} H ${PLUG_WIDTH}`,
  ].join(' ');
}

// A value's small outside corner, turning clockwise like a block's.
function valueCorner(x: number, y: number): string {
  return `A ${VALUE_CORNER_RADIUS} ${VALUE_CORNER_RADIUS} 0 0 1 ${x} ${y}`;
}

// Values and value boxes have softly rounded corners, smaller than a block's (04 §9.1).
function valueOutline(plan: OutlinePlan): string {
  const { bodyWidth: right, height: bottom } = plan;
  const radius = VALUE_CORNER_RADIUS;
  const left = PLUG_WIDTH;
  return [
    `M ${left + radius} 0 H ${right - radius} ${valueCorner(right, radius)}`,
    `${rightEdge(plan)} V ${bottom - radius} ${valueCorner(right - radius, bottom)}`,
    `H ${left + radius} ${valueCorner(left, bottom - radius)}`,
    `${plug(plan.shape)} V ${radius} ${valueCorner(left + radius, 0)} Z`,
  ].join(' ');
}

/** Draws a block's outline as one SVG path, from its shape and sizes (08 §4.1). */
export function drawOutline(plan: OutlinePlan): string {
  if (plan.shape === 'value' || plan.shape === 'yes-no') return valueOutline(plan);
  return `${topEdge(plan)} ${rightEdge(plan)} ${bottomEdge(plan)}`;
}
