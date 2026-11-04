/** At 100% the score is drawn this much bigger than its own pixels, so it reads comfortably. */
export const DEFAULT_SCALE = 1.25;

/** The smallest zoom: half size, to see a long run at once. */
export const MIN_ZOOM = 0.5;
/** The largest zoom: three times the size, to read small marks. */
export const MAX_ZOOM = 3;
// Each press of + or − zooms by this much, so three presses about double the size.
const ZOOM_STEP = 1.25;
// How much one pixel of a mouse wheel or trackpad zooms, so a gentle scroll zooms gently.
const WHEEL_ZOOM_PER_PIXEL = 0.002;

/** A zoom kept between the smallest and the largest. */
export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/** The zoom after a press of +. */
export function zoomedIn(zoom: number): number {
  return clampZoom(zoom * ZOOM_STEP);
}

/** The zoom after a press of −. */
export function zoomedOut(zoom: number): number {
  return clampZoom(zoom / ZOOM_STEP);
}

/** The zoom after a wheel turn with Ctrl or Cmd held: scrolling up (a negative delta) zooms in. */
export function zoomedByWheel(zoom: number, deltaY: number): number {
  return clampZoom(zoom * Math.exp(-deltaY * WHEEL_ZOOM_PER_PIXEL));
}

/** How big the score is drawn at a zoom: 100% is the comfortable default size. */
export function drawnScale(zoom: number): number {
  return zoom * DEFAULT_SCALE;
}

/** A zoom as the percentage it shows, like 125. */
export function zoomPercent(zoom: number): number {
  return Math.round(zoom * 100);
}

/** Where to scroll to after a zoom, so the point at `offset` pixels into the view stays under it. `scroll` is where it was scrolled before. */
export function scrollAfterZoom(scroll: number, offset: number, from: number, to: number): number {
  return ((scroll + offset) / from) * to - offset;
}
