// Within this many pixels of an edge, a dragged box scrolls the timeline.
const EDGE_SIZE = 40;
// How far it scrolls in one screen frame with the pointer at the edge or past it, in pixels.
const FASTEST_STEP = 12;

/** How far the timeline scrolls in one frame while a box is dragged with the pointer at `x`. */
export function scrollStep({ left, right }: { left: number; right: number }, x: number): number {
  const speed = (distance: number) => FASTEST_STEP * Math.min(1, 1 - distance / EDGE_SIZE);
  if (x - left < EDGE_SIZE) return -speed(x - left);
  if (right - x < EDGE_SIZE) return speed(right - x);
  return 0;
}
