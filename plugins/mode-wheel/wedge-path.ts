/** A point on the wheel's picture, in SVG units. */
export type WheelPoint = { x: number; y: number };

/** A ring of the wheel: from its inner radius to its outer radius, around the picture's middle. */
export type WheelRing = { inner: number; outer: number; center: number };

// Step 0 sits at the top, as on a clock, and the steps go clockwise.
const TOP_DEGREES = -90;

function pointAt(center: number, radius: number, degrees: number): WheelPoint {
  const radians = (degrees * Math.PI) / 180;
  return { x: center + radius * Math.cos(radians), y: center + radius * Math.sin(radians) };
}

function middleDegrees(index: number, count: number): number {
  return TOP_DEGREES + (index * 360) / count;
}

/** The SVG path of one wedge of a ring, centred on its step. */
export function wedgePath(index: number, count: number, ring: WheelRing): string {
  const { inner, outer, center } = ring;
  const from = middleDegrees(index, count) - 180 / count;
  const to = middleDegrees(index, count) + 180 / count;
  const outerFrom = pointAt(center, outer, from);
  const outerTo = pointAt(center, outer, to);
  const innerTo = pointAt(center, inner, to);
  const innerFrom = pointAt(center, inner, from);
  return [
    `M ${outerFrom.x} ${outerFrom.y}`,
    `A ${outer} ${outer} 0 0 1 ${outerTo.x} ${outerTo.y}`,
    `L ${innerTo.x} ${innerTo.y}`,
    `A ${inner} ${inner} 0 0 0 ${innerFrom.x} ${innerFrom.y}`,
    'Z',
  ].join(' ');
}

/** Where a wedge's word goes: halfway across the ring, in the middle of its step. */
export function wordPlace(index: number, count: number, ring: WheelRing): WheelPoint {
  return pointAt(ring.center, (ring.inner + ring.outer) / 2, middleDegrees(index, count));
}
