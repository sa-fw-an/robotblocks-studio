import { vi } from 'vitest';
import { writeGif } from './gif-bytes';

export const GIF_URL = 'blob:dancing-cat';
const RED: [number, number, number] = [255, 0, 0];
const BLUE: [number, number, number] = [0, 0, 255];

/** A 1 by 1 GIF that loops forever: red for 0.5 s, then blue for 0.5 s. */
export const RED_THEN_BLUE = writeGif({
  width: 1,
  height: 1,
  colors: [RED, BLUE, RED, BLUE],
  loopCount: 0,
  images: [
    { width: 1, height: 1, indices: [0], delay: 50 },
    { width: 1, height: 1, indices: [1], delay: 50 },
  ],
});

/** How many times the browser was asked to fetch a picture's bytes. */
export const fetched = { count: 0 };

/** Stands in for the browser: `fetch` gives these bytes, and each decoded frame stays the ImageData it was made from. */
export function stubBrowserGif(bytes: Uint8Array): void {
  fetched.count = 0;
  vi.stubGlobal('fetch', () => {
    fetched.count += 1;
    return Promise.resolve(new Response(new Uint8Array(bytes)));
  });
  vi.stubGlobal('createImageBitmap', (data: ImageData) => Promise.resolve(data));
}

/** The color a drawn frame shows, by name, from its one pixel. */
export function colorOf(drawn: unknown): string {
  if (!(drawn instanceof ImageData)) return 'not a frame';
  return drawn.data[0] === 255 ? 'red' : 'blue';
}
