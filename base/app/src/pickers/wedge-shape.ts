/** A ring around a centre point: how far its inside and outside edges are from the centre, in px. */
export type Ring = { center: number; inner: number; outer: number };

// Wedges start at the top and go clockwise, like a clock.
const START_ANGLE = -Math.PI / 2;
// One wedge alone can't be drawn as a full circle with one arc, so it stops just short.
const LONGEST_SPAN = 2 * Math.PI - 0.001;

function pointAt(ring: Ring, radius: number, angle: number): string {
  const x = ring.center + radius * Math.cos(angle);
  const y = ring.center + radius * Math.sin(angle);
  return `${x.toFixed(2)} ${y.toFixed(2)}`;
}

/** Where one of `count` equal wedges starts and ends, in radians, clockwise from the top. */
export function wedgeAngles(index: number, count: number): { start: number; end: number } {
  const span = Math.min((2 * Math.PI) / count, LONGEST_SPAN);
  const start = START_ANGLE + index * span;
  return { start, end: start + span };
}

/** The SVG path of one wedge out of `count` equal wedges in the ring. */
export function wedgePath(ring: Ring, index: number, count: number): string {
  const { start, end } = wedgeAngles(index, count);
  const largeArcFlag = end - start > Math.PI ? 1 : 0;
  return [
    `M ${pointAt(ring, ring.outer, start)}`,
    `A ${ring.outer} ${ring.outer} 0 ${largeArcFlag} 1 ${pointAt(ring, ring.outer, end)}`,
    `L ${pointAt(ring, ring.inner, end)}`,
    `A ${ring.inner} ${ring.inner} 0 ${largeArcFlag} 0 ${pointAt(ring, ring.inner, start)}`,
    'Z',
  ].join(' ');
}

/** Where a wedge's word goes: halfway across the ring, in the middle of the wedge. */
export function wedgeMiddle(ring: Ring, index: number, count: number): { x: number; y: number } {
  const { start, end } = wedgeAngles(index, count);
  const angle = (start + end) / 2;
  const radius = (ring.inner + ring.outer) / 2;
  return { x: ring.center + radius * Math.cos(angle), y: ring.center + radius * Math.sin(angle) };
}
