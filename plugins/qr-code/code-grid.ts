/** The squares of a QR code, row by row. A fixed one belongs to a mark, so it never holds data and is never flipped. */
export type CodeGrid = { side: number; dark: boolean[]; fixed: boolean[] };

/** A grid with every square light. */
export function makeGrid(side: number): CodeGrid {
  const none = Array<boolean>(side * side).fill(false);
  return { side, dark: [...none], fixed: [...none] };
}

/** Whether the square in this column and row is dark. */
export function isDark(grid: CodeGrid, column: number, row: number): boolean {
  return grid.dark[row * grid.side + column] === true;
}

/** Draws one square of a mark. A place outside the grid is left out. */
export function drawFixed(grid: CodeGrid, column: number, row: number, dark: boolean): void {
  if (column < 0 || row < 0 || column >= grid.side || row >= grid.side) return;
  const place = row * grid.side + column;
  grid.dark[place] = dark;
  grid.fixed[place] = true;
}
