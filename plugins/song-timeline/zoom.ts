// A box this wide shows a short name.
const READABLE_BOX = 90;
/** The most zoomed in: a second this wide. */
export const WIDEST_SECOND = 160;
const ZOOM_STEP = 1.5;

/** The zoom that shows the whole song in this many pixels, in pixels for each second. */
export function zoomToFit(width: number, songSeconds: number): number {
  return songSeconds === 0 ? WIDEST_SECOND : Math.min(width / songSeconds, WIDEST_SECOND);
}

/** The zoom at which the names of half the boxes, or more, can be read. */
export function readableZoom(boxSeconds: readonly number[]): number {
  const middle = boxSeconds.toSorted((one, other) => one - other)[
    Math.floor(boxSeconds.length / 2)
  ];
  return middle === undefined ? WIDEST_SECOND : Math.min(READABLE_BOX / middle, WIDEST_SECOND);
}

/** One press of + or −. It goes no further out than the whole song. */
export function zoomBy(zoom: number, steps: number, fit: number): number {
  return Math.min(Math.max(zoom * ZOOM_STEP ** steps, fit), WIDEST_SECOND);
}
