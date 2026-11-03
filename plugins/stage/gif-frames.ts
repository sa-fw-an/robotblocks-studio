import type { GifFile, GifImage } from './gif-read';

// What happens to an image after it shows (GIF89a, section 23).
const CLEAR_TO_BACKGROUND = 2;
const RESTORE_PREVIOUS = 3;
const CHANNELS = 4;
const OPAQUE = 255;

/** One whole frame of a GIF, as it shows: red, green, blue and alpha for every pixel, and its delay in hundredths of a second. */
export type GifFrame = { pixels: Uint8ClampedArray<ArrayBuffer>; delay: number };

/** A GIF's picture area, where each image is painted over the frame before. */
type Screen = { pixels: Uint8ClampedArray<ArrayBuffer>; width: number; height: number };

// Transparent pixels, and colors past the end of the table, leave what is under them.
function paintImage(screen: Screen, image: GifImage): void {
  const right = Math.min(image.left + image.width, screen.width);
  const bottom = Math.min(image.top + image.height, screen.height);
  for (let y = image.top; y < bottom; y++) {
    for (let x = image.left; x < right; x++) {
      const index = image.indices[(y - image.top) * image.width + (x - image.left)] ?? 0;
      if (index === image.transparentIndex || index * 3 + 3 > image.colors.length) continue;
      const at = (y * screen.width + x) * CHANNELS;
      screen.pixels.set(image.colors.subarray(index * 3, index * 3 + 3), at);
      screen.pixels[at + 3] = OPAQUE;
    }
  }
}

// Browsers clear to see-through, not to the file's background color, so the page shows behind.
function clearImage(screen: Screen, image: GifImage): void {
  const right = Math.min(image.left + image.width, screen.width);
  const bottom = Math.min(image.top + image.height, screen.height);
  for (let y = image.top; y < bottom; y++) {
    const rowStart = y * screen.width;
    screen.pixels.fill(0, (rowStart + image.left) * CHANNELS, (rowStart + right) * CHANNELS);
  }
}

/** Paints a GIF's images one over another, as a browser shows them, and gives each whole frame. */
export function composeFrames(file: GifFile): GifFrame[] {
  const pixels = new Uint8ClampedArray(file.width * file.height * CHANNELS);
  const screen: Screen = { pixels, width: file.width, height: file.height };
  const frames: GifFrame[] = [];
  for (const image of file.images) {
    const before = image.disposal === RESTORE_PREVIOUS ? pixels.slice() : undefined;
    paintImage(screen, image);
    frames.push({ pixels: pixels.slice(), delay: image.delay });
    if (image.disposal === CLEAR_TO_BACKGROUND) clearImage(screen, image);
    if (before !== undefined) pixels.set(before);
  }
  return frames;
}
