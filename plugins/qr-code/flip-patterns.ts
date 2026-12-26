import { isDark } from './code-grid';
import type { CodeGrid } from './code-grid';
import { drawPatternNumber } from './fixed-marks';

// Big plain areas, or data that looks like a corner mark, are hard to read. So a code flips some of its squares by one
// of these eight patterns of the standard, the one that leaves the fewest such places.
const PATTERNS: readonly ((column: number, row: number) => boolean)[] = [
  (column, row) => (column + row) % 2 === 0,
  (_column, row) => row % 2 === 0,
  (column) => column % 3 === 0,
  (column, row) => (column + row) % 3 === 0,
  (column, row) => (Math.floor(column / 3) + Math.floor(row / 2)) % 2 === 0,
  (column, row) => ((column * row) % 2) + ((column * row) % 3) === 0,
  (column, row) => (((column * row) % 2) + ((column * row) % 3)) % 2 === 0,
  (column, row) => (((column + row) % 2) + ((column * row) % 3)) % 2 === 0,
];

const LONG_RUNS = /0{5,}|1{5,}/g;
// A corner mark's bars with light beside them. The look-ahead finds ones that overlap too.
const LIKE_A_MARK = /(?=00001011101|10111010000)/g;
const LIGHT_EDGE = '0000';

function flip(grid: CodeGrid, isFlipped: (column: number, row: number) => boolean): CodeGrid {
  const dark = grid.dark.map((wasDark, place) => {
    if (grid.fixed[place] === true) return wasDark;
    return wasDark !== isFlipped(place % grid.side, Math.floor(place / grid.side));
  });
  return { ...grid, dark, fixed: [...grid.fixed] };
}

// Every row and every column, as a text of 0 for light and 1 for dark.
function linesOf(grid: CodeGrid): string[] {
  const places = Array.from({ length: grid.side }, (_place, index) => index);
  const read = (darkAt: (place: number) => boolean) =>
    places.map((place) => (darkAt(place) ? '1' : '0')).join('');
  return places.flatMap((line) => [
    read((place) => isDark(grid, place, line)),
    read((place) => isDark(grid, line, place)),
  ]);
}

function countPlainSquares(grid: CodeGrid): number {
  let count = 0;
  for (let row = 1; row < grid.side; row += 1) {
    for (let column = 1; column < grid.side; column += 1) {
      const isDarkHere = isDark(grid, column, row);
      const isPlain =
        isDarkHere === isDark(grid, column - 1, row) &&
        isDarkHere === isDark(grid, column, row - 1) &&
        isDarkHere === isDark(grid, column - 1, row - 1);
      if (isPlain) count += 1;
    }
  }
  return count;
}

/** How hard a code is to read, counted as the standard does: less is better. */
function countTrouble(grid: CodeGrid): number {
  let trouble = countPlainSquares(grid) * 3;
  for (const line of linesOf(grid)) {
    for (const [run] of line.matchAll(LONG_RUNS)) trouble += run.length - 2;
    trouble += [...`${LIGHT_EDGE}${line}${LIGHT_EDGE}`.matchAll(LIKE_A_MARK)].length * 40;
  }
  const darkShare = grid.dark.filter(Boolean).length / grid.dark.length;
  return trouble + Math.floor(Math.abs(darkShare - 0.5) * 20) * 10;
}

/** The code flipped by the pattern that makes it easiest to read. */
export function flipForReading(grid: CodeGrid): CodeGrid {
  const flipped = PATTERNS.map((isFlipped, number) => {
    const next = flip(grid, isFlipped);
    drawPatternNumber(next, number);
    return { next, trouble: countTrouble(next) };
  });
  return flipped.reduce((best, each) => (each.trouble < best.trouble ? each : best)).next;
}
