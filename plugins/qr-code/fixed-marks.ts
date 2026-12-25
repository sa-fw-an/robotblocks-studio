import type { CodeGrid } from './code-grid';
import { drawFixed } from './code-grid';
import { FIRST_NUMBERED } from './code-sizes';
import type { CodeSize } from './code-sizes';

// The dotted lines that join the three big corner marks run in this row and column.
const LINE_PLACE = 6;

const hasBit = (value: number, bit: number) => ((value >>> bit) & 1) === 1;

// Squares inside squares round a middle one. The rings named in `lightRings` are light, the others dark.
function drawRings(grid: CodeGrid, middle: { column: number; row: number }, lightRings: number[]) {
  const reach = Math.max(...lightRings, 2);
  for (let down = -reach; down <= reach; down += 1) {
    for (let across = -reach; across <= reach; across += 1) {
      const ring = Math.max(Math.abs(down), Math.abs(across));
      drawFixed(grid, middle.column + across, middle.row + down, !lightRings.includes(ring));
    }
  }
}

// Where the small marks go, along both sides alike: evenly from the far corner back to the dotted line.
function smallMarkPlaces({ number, side, marks }: CodeSize): number[] {
  if (marks === 0) return [];
  const step = Math.floor((number * 8 + marks * 3 + 5) / (marks * 4 - 4)) * 2;
  const fromEnd = Array.from({ length: marks - 1 }, (_mark, index) => side - 7 - index * step);
  return [LINE_PLACE, ...fromEnd.reverse()];
}

function drawSmallMarks(grid: CodeGrid, size: CodeSize): void {
  const places = smallMarkPlaces(size);
  const last = places.at(-1);
  for (const row of places) {
    for (const column of places) {
      // Three of the corners have their big marks there.
      const isAtBigMark =
        (row === LINE_PLACE && (column === LINE_PLACE || column === last)) ||
        (row === last && column === LINE_PLACE);
      if (!isAtBigMark) drawRings(grid, { column, row }, [1]);
    }
  }
}

// The size's own number with 12 bits that mend it, beside two of the big marks.
function drawSizeNumber(grid: CodeGrid, { number, side }: CodeSize): void {
  if (number < FIRST_NUMBERED) return;
  let rest = number;
  for (let turn = 0; turn < 12; turn += 1) rest = (rest << 1) ^ ((rest >>> 11) * 0x1f25);
  const bits = (number << 12) | rest;
  for (let bit = 0; bit < 18; bit += 1) {
    const far = side - 11 + (bit % 3);
    const near = Math.floor(bit / 3);
    drawFixed(grid, far, near, hasBit(bits, bit));
    drawFixed(grid, near, far, hasBit(bits, bit));
  }
}

/** Says which of the eight patterns the code was flipped with, twice, with bits that mend it. */
export function drawPatternNumber(grid: CodeGrid, pattern: number): void {
  const { side } = grid;
  // The level Medium is written as 00, so only the pattern's number is left.
  let rest = pattern;
  for (let turn = 0; turn < 10; turn += 1) rest = (rest << 1) ^ ((rest >>> 9) * 0x537);
  const bits = ((pattern << 10) | rest) ^ 0x5412;
  for (let bit = 0; bit < 15; bit += 1) {
    const isSet = hasBit(bits, bit);
    // The first copy goes round the top left mark and jumps over the dotted lines.
    const along = bit < 6 ? bit : bit + 1;
    if (bit < 8) drawFixed(grid, 8, along, isSet);
    else drawFixed(grid, bit === 8 ? 7 : 14 - bit, 8, isSet);
    // The second is split between the other two marks.
    if (bit < 8) drawFixed(grid, side - 1 - bit, 8, isSet);
    else drawFixed(grid, 8, side - 15 + bit, isSet);
  }
  // This one is dark in every code.
  drawFixed(grid, 8, side - 8, true);
}

/** Draws everything in a code that is not data: the marks a camera finds it by, and what kind of code it is. */
export function drawFixedMarks(grid: CodeGrid, size: CodeSize): void {
  const { side } = size;
  for (let place = 0; place < side; place += 1) {
    drawFixed(grid, LINE_PLACE, place, place % 2 === 0);
    drawFixed(grid, place, LINE_PLACE, place % 2 === 0);
  }
  drawRings(grid, { column: 3, row: 3 }, [2, 4]);
  drawRings(grid, { column: side - 4, row: 3 }, [2, 4]);
  drawRings(grid, { column: 3, row: side - 4 }, [2, 4]);
  drawSmallMarks(grid, size);
  drawSizeNumber(grid, size);
  // Marks its squares as fixed. The right number is drawn once a pattern is chosen.
  drawPatternNumber(grid, 0);
}
