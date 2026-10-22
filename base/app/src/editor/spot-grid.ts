import type { Position } from '@rbs/plugin-api';
import type { SpotTarget } from './spot-targets';

// The side of one square cell, in world px.
const CELL_SIZE = 100;

/** A drag's spot targets, sorted into square cells by where the moving blocks' corner must be to reach each one (08 §6.2). */
export type SpotGrid = { targets: readonly SpotTarget[]; cells: Map<string, number[]> };

function cellOf(value: number): number {
  return Math.floor(value / CELL_SIZE);
}

function cellKey(column: number, row: number): string {
  return `${column} ${row}`;
}

/** Sorts the targets into cells. Made once when a drag starts, so a pointer move looks only nearby. */
export function makeSpotGrid(targets: readonly SpotTarget[]): SpotGrid {
  const cells = new Map<string, number[]>();
  targets.forEach((target, index) => {
    const key = cellKey(
      cellOf(target.point.x - target.offset.x),
      cellOf(target.point.y - target.offset.y),
    );
    const cell = cells.get(key) ?? [];
    cell.push(index);
    cells.set(key, cell);
  });
  return { targets, cells };
}

/** The targets in every cell that `reach` touches around `corner`, in their first order, so ties go as before. */
export function findTargetsNear(grid: SpotGrid, corner: Position, reach: number): SpotTarget[] {
  const found: number[] = [];
  for (let column = cellOf(corner.x - reach); column <= cellOf(corner.x + reach); column++) {
    for (let row = cellOf(corner.y - reach); row <= cellOf(corner.y + reach); row++) {
      found.push(...(grid.cells.get(cellKey(column, row)) ?? []));
    }
  }
  return found
    .toSorted((first, second) => first - second)
    .flatMap((index) => grid.targets[index] ?? []);
}
