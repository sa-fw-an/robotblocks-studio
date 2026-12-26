import { makeCodeBytes } from './code-bytes';
import { makeGrid } from './code-grid';
import type { CodeGrid } from './code-grid';
import { drawFixedMarks } from './fixed-marks';
import { flipForReading } from './flip-patterns';

// The column of the dotted line holds no data, so the pairs of columns left of it start one further on.
const LINE_COLUMN = 6;

// The bits go up and down in columns two wide, from the bottom right corner, round the marks.
function drawBytes(grid: CodeGrid, bytes: readonly number[]): void {
  const { side } = grid;
  let bit = 0;
  for (let pair = side - 1; pair > 0; pair -= 2) {
    const right = pair <= LINE_COLUMN ? pair - 1 : pair;
    const isGoingUp = ((right + 1) & 2) === 0;
    for (let square = 0; square < side * 2; square += 1) {
      const down = Math.floor(square / 2);
      const row = isGoingUp ? side - 1 - down : down;
      const place = row * side + right - (square % 2);
      if (grid.fixed[place] === true) continue;
      const byte = bytes[Math.floor(bit / 8)] ?? 0;
      grid.dark[place] = ((byte >>> (7 - (bit % 8))) & 1) === 1;
      bit += 1;
    }
  }
}

/** The QR code of a text, as small as it can be, or undefined when the text is too long for one. */
export function makeQrCode(text: string): CodeGrid | undefined {
  const made = makeCodeBytes(text);
  if (made === undefined) return undefined;
  const grid = makeGrid(made.size.side);
  drawFixedMarks(grid, made.size);
  drawBytes(grid, made.bytes);
  return flipForReading(grid);
}
