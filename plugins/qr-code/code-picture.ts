import type { CodeGrid } from './code-grid';
import { isDark } from './code-grid';
import { INK, PAPER } from './colors';

/** The light squares a camera needs on every side of a code, by the standard. */
export const QUIET_SQUARES = 4;
// The saved picture is about this wide, sharp enough to print on a page.
const PICTURE_PX = 1000;

/** The dark squares as one path of an SVG picture, one square a unit wide, with the quiet border round them. */
export function pathOf(grid: CodeGrid): string {
  const places = Array.from({ length: grid.side }, (_place, index) => index);
  const squares = places.flatMap((row) =>
    places
      .filter((column) => isDark(grid, column, row))
      .map((column) => `M${column + QUIET_SQUARES} ${row + QUIET_SQUARES}h1v1h-1z`),
  );
  return squares.join('');
}

/** The code as a PNG file, each square a whole number of pixels, so its edges stay sharp. Null when the browser can't. */
export function drawPng(grid: CodeGrid): Promise<Blob | null> {
  const squares = grid.side + QUIET_SQUARES * 2;
  const squarePx = Math.ceil(PICTURE_PX / squares);
  const canvas = document.createElement('canvas');
  canvas.width = squares * squarePx;
  canvas.height = canvas.width;
  const pen = canvas.getContext('2d');
  if (pen === null) return Promise.resolve(null);
  pen.fillStyle = PAPER;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.scale(squarePx, squarePx);
  pen.fillStyle = INK;
  pen.fill(new Path2D(pathOf(grid)));
  return new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });
}
