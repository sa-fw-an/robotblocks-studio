import type { CellPlace } from '@rbs/plugin-api';
import { markCell } from './grid';
import type { Grid } from './grid';

/** Tells whether the cell is marked. */
export function isMarked(grid: Grid, place: CellPlace): boolean {
  return grid.columns[place.column]?.marked.includes(place.row) ?? false;
}

/** Marks, or unmarks, every cell on the straight line between two cells, both ends too: a fast drag skips cells. */
export function paintLine(grid: Grid, from: CellPlace, to: CellPlace, shouldMark: boolean): Grid {
  const rows = to.row - from.row;
  const columns = to.column - from.column;
  const steps = Math.max(Math.abs(rows), Math.abs(columns), 1);
  let painted = grid;
  for (let step = 0; step <= steps; step += 1) {
    const row = from.row + Math.round((rows * step) / steps);
    const column = from.column + Math.round((columns * step) / steps);
    painted = markCell(painted, column, row, shouldMark);
  }
  return painted;
}
