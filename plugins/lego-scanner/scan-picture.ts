import type { Rgb } from './brick-colors';
import { colorFamily } from './brick-colors';

/** A picture's pixels as the browser's canvas gives them: four numbers per pixel (red, green, blue, alpha), row by row. */
export type Picture = Pick<ImageData, 'width' | 'height' | 'data'>;

/** How many rows and columns the grid over the picture has. */
export type GridSize = { rows: number; columns: number };

type Box = { left: number; top: number; right: number; bottom: number };

const NUMBERS_PER_PIXEL = 4;
const ALPHA = 3;
// The family of a cell with no picture in it, like the edge of a picture zoomed out: never a brick.
const NO_PICTURE = '';

function cellBox(picture: Picture, size: GridSize, row: number, column: number): Box {
  return {
    left: Math.floor((column * picture.width) / size.columns),
    right: Math.floor(((column + 1) * picture.width) / size.columns),
    top: Math.floor((row * picture.height) / size.rows),
    bottom: Math.floor(((row + 1) * picture.height) / size.rows),
  };
}

/** The average colour of the pixels in a box of the picture. Clear pixels, where there is no picture, don't count. */
function averageColor(picture: Picture, box: Box): Rgb | undefined {
  const sum = { red: 0, green: 0, blue: 0 };
  let count = 0;
  for (let y = box.top; y < box.bottom; y++) {
    for (let x = box.left; x < box.right; x++) {
      const start = (y * picture.width + x) * NUMBERS_PER_PIXEL;
      if (picture.data[start + ALPHA] === 0) continue;
      sum.red += picture.data[start] ?? 0;
      sum.green += picture.data[start + 1] ?? 0;
      sum.blue += picture.data[start + 2] ?? 0;
      count += 1;
    }
  }
  if (count === 0) return undefined;
  return { red: sum.red / count, green: sum.green / count, blue: sum.blue / count };
}

// The background is the colour family most cells have, like the green of a base plate or white paper.
function mostCommon(families: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const family of families) {
    if (family !== NO_PICTURE) counts.set(family, (counts.get(family) ?? 0) + 1);
  }
  let found = '';
  for (const [family, count] of counts) if (count > (counts.get(found) ?? 0)) found = family;
  return found;
}

/** The colour family of one cell of the grid, like the eye dropper picks for the background. */
export function cellFamily(picture: Picture, size: GridSize, row: number, column: number): string {
  const color = averageColor(picture, cellBox(picture, size, row, column));
  return color === undefined ? NO_PICTURE : colorFamily(color);
}

/** Which cells of the grid hold a brick: a cell is on when its average colour is in another family than the background.
 * The background is the family picked with the eye dropper, or else the one most cells have. */
export function scanPicture(picture: Picture, size: GridSize, picked?: string): boolean[][] {
  const families = Array.from({ length: size.rows }, (_unused, row) =>
    Array.from({ length: size.columns }, (_unusedToo, column) =>
      cellFamily(picture, size, row, column),
    ),
  );
  const background = picked ?? mostCommon(families.flat());
  return families.map((row) => row.map((family) => family !== NO_PICTURE && family !== background));
}
