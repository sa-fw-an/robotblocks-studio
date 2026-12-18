import type { Picture } from './scan-picture';

/** The smallest and largest zoom, in percent of the picture's size. */
export const SMALLEST_ZOOM = 10;
export const LARGEST_ZOOM = 300;
const PERCENT = 100;
const NUMBERS_PER_PIXEL = 4;

/** Keeps a zoom, in percent, inside its range. */
export function keepZoomInRange(zoom: number): number {
  return Math.min(Math.max(zoom, SMALLEST_ZOOM), LARGEST_ZOOM);
}

// Which pixel of the picture a pixel of the board shows, zoomed around the middle. Undefined when off the picture.
function sourceOf(place: number, size: number, scale: number): number | undefined {
  const source = Math.floor((place - size / 2) / scale + size / 2);
  return source >= 0 && source < size ? source : undefined;
}

/** The picture as the board shows it at this zoom in percent, at the same size, so the scan reads what the person sees.
 * Zoomed out, the edges that the picture no longer covers are clear, and no brick is read there. */
export function zoomPicture(picture: Picture, zoom: number): Picture {
  if (zoom === PERCENT) return picture;
  const scale = zoom / PERCENT;
  const { width, height } = picture;
  const data = new Uint8ClampedArray(width * height * NUMBERS_PER_PIXEL);
  for (let y = 0; y < height; y++) {
    const sourceY = sourceOf(y, height, scale);
    for (let x = 0; x < width; x++) {
      const sourceX = sourceOf(x, width, scale);
      if (sourceX === undefined || sourceY === undefined) continue;
      const from = (sourceY * width + sourceX) * NUMBERS_PER_PIXEL;
      data.set(
        picture.data.subarray(from, from + NUMBERS_PER_PIXEL),
        (y * width + x) * NUMBERS_PER_PIXEL,
      );
    }
  }
  return { width, height, data };
}
