/** A cell of the grid, by its row number and its column number. */
export type CellPlace = { row: number; column: number };

/** How many rows and columns a grid of cells has. */
export type GridSize = { rows: number; columns: number };

const STEPS: Record<string, CellPlace> = {
  ArrowUp: { row: -1, column: 0 },
  ArrowDown: { row: 1, column: 0 },
  ArrowLeft: { row: 0, column: -1 },
  ArrowRight: { row: 0, column: 1 },
};

// In right-to-left the grid is mirrored, so Left and Right swap to follow the picture.
const MIRRORED_KEYS: Record<string, string> = { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' };

function keepInside(number: number, count: number): number {
  return Math.min(Math.max(number, 0), count - 1);
}

/** A place kept inside the grid, for when rows or columns were just removed. */
export function placeInside(place: CellPlace, size: GridSize): CellPlace {
  return { row: keepInside(place.row, size.rows), column: keepInside(place.column, size.columns) };
}

/** Where the focus goes from a cell for this key, in a grid where only one cell is a Tab stop: arrows move one cell, Home and End go to the ends of the row. Undefined for any other key. */
export function cellAfterKey(
  key: string,
  from: CellPlace,
  size: GridSize,
  isRightToLeft: boolean,
): CellPlace | undefined {
  if (key === 'Home') return { row: from.row, column: 0 };
  if (key === 'End') return { row: from.row, column: size.columns - 1 };
  const step = STEPS[isRightToLeft ? (MIRRORED_KEYS[key] ?? key) : key];
  if (step === undefined) return undefined;
  return placeInside({ row: from.row + step.row, column: from.column + step.column }, size);
}
